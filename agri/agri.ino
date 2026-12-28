#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>

#define SDA_PIN 8
#define SCL_PIN 9
#define DHT_PIN 5
#define DHT_TIPO DHT22   // se for DHT11, troque por DHT11

Adafruit_SSD1306 display(128, 64, &Wire, -1);
DHT dht(DHT_PIN, DHT_TIPO);

void setup() {
  Serial.begin(115200);
  Wire.begin(SDA_PIN, SCL_PIN);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  dht.begin();
}

void loop() {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();

  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("Agricultura Inteligente");

  if (isnan(temp) || isnan(hum)) {
    display.setCursor(0, 24);
    display.println("Erro no DHT22!");
    Serial.println("Erro a ler o DHT22");
  } else {
    display.setTextSize(2);
    display.setCursor(0, 16);
    display.print(temp, 1);
    display.println(" C");
    display.setCursor(0, 40);
    display.print(hum, 0);
    display.println(" %");
    Serial.printf("Temp: %.1f C  Hum: %.0f %%\n", temp, hum);
  }
  display.display();
  delay(2000);   // o DHT22 só lê de 2 em 2 segundos
}