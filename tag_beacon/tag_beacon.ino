/**
 * ESP32 BLE Beacon simples anunciando nome "ESP32_TAG"
 * Biblioteca: ESP32 BLE Arduino (NimBLE ou BLE clássico)
 * Instale em: Arduino IDE > Library Manager > "ESP32 BLE Arduino"
 */

#include <Arduino.h>
#include "config.h"

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLEAdvertising.h>

BLEAdvertising* pAdvertising = nullptr;

void setup() {
  Serial.begin(115200);
  delay(500);

  // Inicia BLE
  BLEDevice::init(BEACON_NAME);

  // Opcional: definir potência de TX
  BLEDevice::setPower((esp_power_level_t)ESP_PWR_LVL_P0); // 0 dBm

  // Cria servidor dummy só para habilitar advertising
  BLEServer* pServer = BLEDevice::createServer();

  pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->setScanResponse(false);
  pAdvertising->setAdvertisementType(ADV_TYPE_NONCONN_IND);

  // Intervalo de advertising (N * 0.625ms)
  // 200ms ~ 320 * 0.625ms
  pAdvertising->setMinInterval(320);
  pAdvertising->setMaxInterval(320);

  // Inicia anúncio
  pAdvertising->start();
  Serial.println("BLE Advertising iniciado com nome: " BEACON_NAME);
}

void loop() {
  // Apenas mantém o advertising ativo
  delay(1000);
}
