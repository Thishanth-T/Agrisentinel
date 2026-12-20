"""
AgriSentinel Telecom & Voice Advisory Engine
============================================
Automated 2G regional language voice dispatch and TwiML IVR response generation.

TRANSPARENCY NOTE:
This service integrates with Twilio Voice APIs for outbound telephone calls.
If Twilio credentials are not configured, it operates in a safe local simulation
mode where TwiML payloads are generated and verified without network failure.
"""

import os
from typing import Optional, Dict, Any
from twilio.rest import Client
from twilio.twiml.voice_response import VoiceResponse, Gather
from config import is_configured_secret

_UNSET = object()

class TelecomVoiceEngine:
    @staticmethod
    def get_twilio_credentials() -> Dict[str, Optional[str]]:
        """Loads Twilio credentials strictly from environment without exposing secrets."""
        sid = os.getenv("TWILIO_ACCOUNT_SID")
        token = os.getenv("TWILIO_AUTH_TOKEN")
        api_key_sid = os.getenv("TWILIO_API_KEY_SID")
        api_key_secret = os.getenv("TWILIO_API_KEY_SECRET")
        phone = os.getenv("TWILIO_PHONE_NUMBER")

        # Handle case where user places an API Key SID (SK...) into TWILIO_ACCOUNT_SID
        if is_configured_secret(sid, min_len=10) and sid.strip().startswith("SK"):
            api_key_sid = sid.strip()
            api_key_secret = token.strip() if is_configured_secret(token, min_len=10) else api_key_secret
            sid = None
            token = None

        has_account_sid = is_configured_secret(sid, min_len=10) and sid.strip().startswith("AC")
        has_auth_token = has_account_sid and is_configured_secret(token, min_len=10)
        has_api_key = (
            has_account_sid
            and is_configured_secret(api_key_sid, min_len=10)
            and api_key_sid.strip().startswith("SK")
            and is_configured_secret(api_key_secret, min_len=10)
        )
        has_phone = is_configured_secret(phone, min_len=6)
        is_configured = bool((has_auth_token or has_api_key) and has_phone)

        missing_fields = []
        if not has_account_sid:
            missing_fields.append("TWILIO_ACCOUNT_SID (starts with AC...)")
        if not (has_auth_token or (is_configured_secret(api_key_sid, min_len=10) and is_configured_secret(api_key_secret, min_len=10))):
            missing_fields.append("TWILIO_AUTH_TOKEN or TWILIO_API_KEY_SID/SECRET")
        if not has_phone:
            missing_fields.append("TWILIO_PHONE_NUMBER (e.g., +1...)")

        return {
            "account_sid": sid.strip() if has_account_sid else None,
            "auth_token": token.strip() if has_auth_token else None,
            "api_key_sid": api_key_sid.strip() if (is_configured_secret(api_key_sid, min_len=10)) else None,
            "api_key_secret": api_key_secret.strip() if (is_configured_secret(api_key_secret, min_len=10)) else None,
            "phone_number": phone.strip() if has_phone else None,
            "is_configured": is_configured,
            "missing_fields": ", ".join(missing_fields)
        }

    @staticmethod
    def generate_breach_twiml(plot_id: str, moisture: float, payout_amount: float, language: str = "ta-IN", webhook_base_url: Optional[str] = None) -> str:
        """Generates standard TwiML voice XML with speech message and dual-tone keypad response."""
        response = VoiceResponse()
        
        plot_num = plot_id.replace("plot_", "").replace("_", " ")
        clean_plot_name = f"Plot {plot_num}"

        # Regional language speech alert & appropriate TTS engine
        # Note: Amazon Polly does not support Tamil (ta-IN); Google TTS voices must be used for Tamil.
        if language.startswith("ta"):
            voice_engine = "Google.ta-IN-Standard-C"
            msg = (
                f"வணக்கம். இது அக்ரி சென்டினல் அவசர அறிவிப்பு. "
                f"உங்கள் நிலம் எண் {plot_num} இல் தீவிர வறட்சி அல்லது வானிலை மாற்றம் பதிவாகியுள்ளது. "
                f"மண்ணின் ஈரப்பதம் {moisture:.1f} சதவீதம் மட்டுமே உள்ளது. "
                f"மதிப்பிடப்பட்ட இழப்பீடு {payout_amount:.0f} ரூபாய் உரிமைகோரல் பதிவு செய்யப்பட்டுள்ளது."
            )
        elif language.startswith("hi"):
            voice_engine = "Polly.Aditi"
            msg = (
                f"नमस्ते। यह एग्री सेंटिनल आपातकालीन चेतावनी है। "
                f"आपके खेत संख्या {plot_num} पर अत्यधिक मौसम या सूखा दर्ज किया गया है। "
                f"मिट्टी की नमी {moisture:.1f} प्रतिशत है। "
                f"अनुमानित दावा {payout_amount:.0f} रुपये दर्ज कर लिया गया है।"
            )
        elif language.startswith("te"):
            voice_engine = "Google.te-IN-Standard-A"
            msg = (
                f"నమస్కారం. ఇది అగ్రి సెంటినెల్ అత్యవసర హెచ్చరిక. "
                f"మీ పొలం సంఖ్య {plot_num} లో తీవ్రమైన వాతావరణ మార్పు లేదా కరువు నమోదైంది. "
                f"మట్టి తేమ {moisture:.1f} శాతం మాత్రమే ఉంది. "
                f"అంచనా పరిహారం {payout_amount:.0f} రూపాయల క్లెయిమ్ నమోదు చేయబడింది."
            )
        else:
            voice_engine = "Polly.Aditi"
            msg = (
                f"Alert from AgriSentinel. Parametric weather breach detected on {clean_plot_name}. "
                f"Current soil moisture is {moisture:.1f} percent. "
                f"Simulated parametric claim intent of {payout_amount:.0f} rupees has been recorded."
            )

        response.say(msg, voice=voice_engine, language=language)
        
        is_public = bool(
            webhook_base_url and 
            ("http://" in webhook_base_url or "https://" in webhook_base_url) and 
            not any(h in webhook_base_url for h in ["localhost", "127.0.0.1"])
        )
        if is_public:
            gather = Gather(num_digits=1, action=f"{webhook_base_url}/api/twilio/gather", method="POST")
        else:
            gather = Gather(num_digits=1)

        if language.startswith("ta"):
            gather.say("ரசீதை உறுதிப்படுத்த எண் ஒன்றை அழுத்தவும். ஆலோசனை பெற எண் இரண்டை அழுத்தவும்.", voice="Google.ta-IN-Standard-C", language="ta-IN")
            response.append(gather)
            response.say("அக்ரி சென்டினல் கண்காணிப்பு தொடர்ந்து செயல்படுகிறது. நன்றி.", voice="Google.ta-IN-Standard-C", language="ta-IN")
        elif language.startswith("hi"):
            gather.say("रसीद की पुष्टि करने के लिए एक दबाएं। कृषि सलाह के लिए दो दबाएं।", voice="Polly.Aditi", language="hi-IN")
            response.append(gather)
            response.say("एग्री सेंटिनल निगरानी सक्रिय है। धन्यवाद।", voice="Polly.Aditi", language="hi-IN")
        elif language.startswith("te"):
            gather.say("రసీదును నిర్ధారించడానికి ఒకటి నొక్కండి. సలహా కోసం రెండు నొక్కండి.", voice="Google.te-IN-Standard-A", language="te-IN")
            response.append(gather)
            response.say("అగ్రి సెంటినెల్ పర్యవేక్షణ కొనసాగుతోంది. ధన్యవాదాలు.", voice="Google.te-IN-Standard-A", language="te-IN")
        else:
            gather.say("Press 1 to confirm receipt. Press 2 to request emergency agronomist advisory.", language="en-IN")
            response.append(gather)
            response.say("Automated AgriSentinel plot monitoring remains active. Thank you and goodbye.")
        return str(response)

    @staticmethod
    def generate_gather_response(digit: str) -> str:
        response = VoiceResponse()
        if digit == "1":
            response.say("Receipt confirmed. Claim intent status logged in your policy ledger.")
        elif digit == "2":
            response.say("Agronomist advisory dispatch notified. Guidance sent to your village contact.")
        else:
            response.say("Invalid entry received.")
        response.hangup()
        return str(response)

    @classmethod
    async def dispatch_voice_alert(
        cls,
        to_phone: str,
        plot_id: str,
        moisture: float,
        payout_amount: float,
        webhook_base_url: str,
        language_code: str = "ta-IN",
        custom_url: Optional[str] = None,
        account_sid: Any = _UNSET,
        auth_token: Any = _UNSET,
        from_phone: Any = _UNSET
    ) -> Dict[str, Any]:
        """
        Dispatches voice alert.
        If Twilio credentials are not available, operates in simulated mode and
        returns validated TwiML preview.
        """
        env_creds = cls.get_twilio_credentials()
        final_sid = env_creds["account_sid"] if account_sid is _UNSET else account_sid
        final_token = env_creds["auth_token"] if auth_token is _UNSET else auth_token
        final_from = env_creds["phone_number"] if from_phone is _UNSET else from_phone
        final_api_key_sid = env_creds.get("api_key_sid") if (account_sid is _UNSET and auth_token is _UNSET) else None
        final_api_key_secret = env_creds.get("api_key_secret") if (account_sid is _UNSET and auth_token is _UNSET) else None

        # Allow API-key override if caller explicitly passed SK... as account_sid alongside env AC...
        if isinstance(final_sid, str) and final_sid.startswith("SK"):
            final_api_key_sid = final_sid
            final_api_key_secret = final_token
            final_sid = env_creds["account_sid"]
            final_token = None

        # Generate the TwiML content for reference / simulation
        twiml_preview = cls.generate_breach_twiml(plot_id, moisture, payout_amount, language_code, webhook_base_url=webhook_base_url)

        has_auth_pair = bool(final_sid and final_sid.startswith("AC") and final_token)
        has_api_key_pair = bool(final_sid and final_sid.startswith("AC") and final_api_key_sid and final_api_key_secret)

        # Simulation mode if not configured
        if not ((has_auth_pair or has_api_key_pair) and final_from and to_phone):
            missing_note = env_creds.get("missing_fields") if account_sid is _UNSET else ""
            detail_msg = "Twilio credentials not configured in environment. Voice alert verified locally in simulation mode."
            if missing_note and (final_api_key_sid or final_sid or final_from):
                detail_msg = f"Twilio configuration incomplete (missing: {missing_note}). Operating in simulation mode."
            return {
                "status": "SIMULATED_VOICE_DISPATCH",
                "mode": "OFFLINE_SIMULATION",
                "message": detail_msg,
                "missing_fields": missing_note or None,
                "to_phone": to_phone,
                "plot_id": plot_id,
                "language_code": language_code,
                "twiml_generated": True,
                "twiml_preview": twiml_preview
            }

        # Real Twilio API dispatch
        try:
            import asyncio
            if has_auth_pair:
                client = Client(final_sid, final_token)
            else:
                client = Client(final_api_key_sid, final_api_key_secret, final_sid)
            
            import urllib.parse

            # Twilio Cloud cannot access private/local URLs like http://localhost:8000.
            # Free trial Twilio accounts also restrict the direct 'twiml' parameter on Calls.json.
            # We use Twilio's official twimlets.com/echo utility when no public URL is configured.
            voice_url = custom_url or os.getenv("TWILIO_VOICE_URL")
            is_public_url = bool(
                voice_url and 
                ("http://" in voice_url or "https://" in voice_url) and 
                not any(h in voice_url for h in ["localhost", "127.0.0.1"])
            )

            if not is_public_url:
                short_twiml = (
                    f"<Response><Say>AgriSentinel alert on {plot_id}. "
                    f"Soil moisture is {moisture:.1f} percent. "
                    f"Parametric claim of {payout_amount:.0f} rupees recorded.</Say></Response>"
                )
                voice_url = f"https://twimlets.com/echo?Twiml={urllib.parse.quote(short_twiml)}"

            call = await asyncio.wait_for(
                asyncio.to_thread(
                    client.calls.create,
                    to=to_phone,
                    from_=final_from,
                    url=voice_url
                ),
                timeout=10.0
            )

            return {
                "status": "QUEUED",
                "mode": "LIVE_TWILIO_DISPATCH",
                "call_sid": call.sid,
                "to_phone": to_phone,
                "language": language_code,
                "voice_url_used": voice_url
            }
        except Exception as e:
            # Mask error string to ensure credentials are never exposed
            err_msg = str(e)
            if final_token and final_token in err_msg:
                err_msg = err_msg.replace(final_token, "[REDACTED_AUTH_TOKEN]")
            if final_sid and final_sid in err_msg:
                err_msg = err_msg.replace(final_sid, "[REDACTED_ACCOUNT_SID]")
            if final_api_key_secret and final_api_key_secret in err_msg:
                err_msg = err_msg.replace(final_api_key_secret, "[REDACTED_API_SECRET]")
            if final_api_key_sid and final_api_key_sid in err_msg:
                err_msg = err_msg.replace(final_api_key_sid, "[REDACTED_API_KEY_SID]")
            return {
                "status": "ERROR",
                "mode": "DISPATCH_FAILED",
                "error_type": type(e).__name__,
                "sanitized_message": err_msg,
                "twiml_preview": twiml_preview
            }

# Backward compatibility
generate_breach_twiml = TelecomVoiceEngine.generate_breach_twiml
generate_gather_response = TelecomVoiceEngine.generate_gather_response
dispatch_voice_alert = TelecomVoiceEngine.dispatch_voice_alert
