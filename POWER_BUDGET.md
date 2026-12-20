# Node Power Budget & BOM — Team HWA26-9JQU

## 1. Measured / Rated Current Draw (3.7V Li-Ion / 5V USB)

| Component | Active Mode | Deep Sleep Mode | Notes |
| --- | --- | --- | --- |
| **ESP32 DevKit** | ~160 mA (Wi-Fi TX) | ~0.15 mA | 5s active / 55s sleep cycle |
| **BME280 (I2C)** | 0.7 mA | 0.001 mA | Temp / Humidity / Pressure |
| **Capacitive Soil V2.0** | 5.0 mA | 0.0 mA (gated) | Analog ADC (`D34`) |
| **YL-83 Rain + Reed** | 4.0 mA | 0.0 mA | Digital + ISR (`D26`, `D27`) |
| **1.8" TFT SPI** | 25.0 mA | 0.0 mA | Backlight off in sleep |
| **MAX98357A + 3W Speaker** | 180 mA (voice peak) | 0.01 mA | Only active on breach/PTT |

## 2. Battery & Solar Sizing
- **Average Current (10% duty cycle):** ~21 mA
- **2000 mAh 18650 Li-Ion:** ~95 hours (~4 days) without solar
- **5V 1.5W Solar Panel + TP4056:** Replenishes daily draw (~500 mAh/day) in ~2.5 hours of sunlight for continuous field operation.

## 3. Bill of Materials (Node 1)
- ESP32 DevKit: ₹420
- BME280 Sensor: ₹180
- Capacitive Soil Moisture V2.0: ₹95
- YL-83 Rain Sensor + Reed Switch: ₹110
- 1.8" TFT SPI Display: ₹290
- MAX98357A I2S Amp + 3W Speaker: ₹260
- 18650 Battery + Holder + TP4056 + Solar Panel: ₹380
- **Total BOM Cost:** **₹1,735**
