/****************************************************
 * AGRICULTURA INTELIGENTE — WoT
 * ESP32 com MQTT + HTTP (Wokwi + Cloudflare Tunnel)
 * UC Web das Coisas | IPBeja 2025/2026
 ****************************************************/

/****************************************************
 * 1) BIBLIOTECAS
 ****************************************************/
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>   // HTTPS (Cloudflare)
#include <PubSubClient.h>       // MQTT
#include <ArduinoJson.h>        // JSON

#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>
#include <OneWire.h>
#include <DallasTemperature.h>

/****************************************************
 * 2) OLED
 ****************************************************/
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

/****************************************************
 * 3) PINOS
 ****************************************************/
#define PIN_OLED_SDA 21
#define PIN_OLED_SCL 22
#define PIN_DHT      15
#define DHTTYPE      DHT22
#define PIN_DS18B20  4
#define PIN_SOLO     33
#define PIN_CHUVA    36
#define PIN_RELE     26
#define PIN_PIR      13
#define PIN_BUZZER   19

/****************************************************
 * 4) OBJETOS
 ****************************************************/
DHT dht(PIN_DHT, DHTTYPE);
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds18b20(&oneWire);
WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

/****************************************************
 * 5) CREDENCIAIS — Wokwi + Backend
 ****************************************************/
const char* WIFI_SSID     = "Wokwi-GUEST";
const char* WIFI_PASSWORD = "";

// MQTT opcional (não funciona no Wokwi sem túnel TCP)
const bool  USAR_MQTT     = false;
const char* MQTT_BROKER   = "192.168.1.100";   // ignorado no Wokwi
const int   MQTT_PORT     = 1883;
const char* MQTT_USER     = "agri_esp32";
const char* MQTT_PASS     = "secret";
const char* MQTT_CLIENT   = "esp32-agri-01";

// Backend HTTP via Cloudflare Tunnel (HTTPS obrigatório)
const char* API_URL       = "https://ultimately-anchor-partners-restrictions.trycloudflare.com";

// Token JWT (se o backend exigir)
const char* API_TOKEN = "Bearer <TOKEN_REAL>";

/****************************************************
 * 6) TÓPICOS MQTT
 ****************************************************/
#define TOPIC_DHT22      "agri/sensores/dht22"
#define TOPIC_SOLO       "agri/sensores/solo"
#define TOPIC_CHUVA      "agri/sensores/chuva"
#define TOPIC_DS18B20    "agri/sensores/temperatura_solo"
#define TOPIC_PIR        "agri/sensores/pir"
#define TOPIC_STATUS     "agri/sistema/status"
#define TOPIC_ALARME     "agri/alarmes/solo_seco"
#define TOPIC_CMD_BOMBA  "agri/atuadores/bomba/cmd"

/****************************************************
 * 7) VARIÁVEIS DE ESTADO
 ****************************************************/
unsigned long lastRead   = 0;
unsigned long lastMqttRe = 0;
const unsigned long INTERVALO       = 2000;
const unsigned long MQTT_RECONNECT  = 5000;

float tempAr      = 0;
float umidadeAr   = 0;
float tempSolo    = 0;
float soloPercent = 0;
float chuvaPercent= 0;

bool bombaRemota  = false;
bool ligarBomba   = false;

/****************************************************
 * 8) CALLBACK MQTT — comandos da bomba
 ****************************************************/
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  if (!USAR_MQTT) return;

  String msg;
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];

  if (String(topic) == TOPIC_CMD_BOMBA) {
    StaticJsonDocument<64> doc;
    if (!deserializeJson(doc, msg)) {
      bombaRemota = (String((const char*)doc["estado"]) == "on");
    }
  }
}

/****************************************************
 * 9) CONEXÃO MQTT
 ****************************************************/
void conectarMQTT() {
  if (!USAR_MQTT) return;

  while (!mqttClient.connected()) {
    if (mqttClient.connect(MQTT_CLIENT, MQTT_USER, MQTT_PASS)) {
      mqttClient.subscribe(TOPIC_CMD_BOMBA);
      mqttClient.publish(TOPIC_STATUS, "{\"estado\":\"online\"}");
    } else {
      delay(5000);
    }
  }
}

/****************************************************
 * 10) PUBLICAR LEITURAS VIA MQTT
 ****************************************************/
void publicarMQTT() {
  if (!USAR_MQTT) return;
  if (!mqttClient.connected()) return;

  StaticJsonDocument<128> doc;
  char buf[128];

  doc.clear();
  doc["temperatura"] = tempAr;
  doc["humidade"]    = umidadeAr;
  serializeJson(doc, buf);
  mqttClient.publish(TOPIC_DHT22, buf);

  doc.clear();
  doc["humidade_pct"] = soloPercent;
  serializeJson(doc, buf);
  mqttClient.publish(TOPIC_SOLO, buf);

  doc.clear();
  doc["intensidade_pct"] = chuvaPercent;
  serializeJson(doc, buf);
  mqttClient.publish(TOPIC_CHUVA, buf);

  doc.clear();
  doc["temperatura"] = tempSolo;
  serializeJson(doc, buf);
  mqttClient.publish(TOPIC_DS18B20, buf);

  doc.clear();
  doc["presenca"] = (bool)digitalRead(PIN_PIR);
  serializeJson(doc, buf);
  mqttClient.publish(TOPIC_PIR, buf);
}

/****************************************************
 * 11) ENVIAR PARA API HTTP (Cloudflare Tunnel)
 ****************************************************/
void enviarHTTP() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure secureClient;
  secureClient.setInsecure();   // ignora certificado (Cloudflare)
  secureClient.setTimeout(15000);

  HTTPClient http;
  http.setTimeout(15000);

  bool ok = http.begin(secureClient, String(API_URL) + "/api/sensores");
  if (!ok) {
    Serial.println("[HTTP] Falha em http.begin()");
    return;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", API_TOKEN);

  StaticJsonDocument<256> doc;
  doc["dht22"]["temperatura"]  = tempAr;
  doc["dht22"]["humidade"]     = umidadeAr;
  doc["solo"]["humidade_pct"]  = soloPercent;
  doc["solo"]["temperatura"]   = tempSolo;
  doc["chuva"]["intensidade"]  = chuvaPercent;
  doc["pir"]["presenca"]       = (bool)digitalRead(PIN_PIR);
  doc["bomba"]["estado"]       = ligarBomba ? "on" : "off";

  char body[256];
  serializeJson(doc, body);

  int code = http.POST(body);
  Serial.printf("[HTTP] POST → %d\n", code);

  http.end();
}

/****************************************************
 * 12) LER COMANDO DE REGA VIA HTTP
 ****************************************************/
bool lerComandoHTTP() {
  if (WiFi.status() != WL_CONNECTED) return false;

  WiFiClientSecure secureClient;
  secureClient.setInsecure();

  HTTPClient http;
  http.begin(secureClient, String(API_URL) + "/api/atuadores/bomba");
  http.addHeader("Authorization", API_TOKEN);

  int code = http.GET();
  if (code == 200) {
    String payload = http.getString();
    StaticJsonDocument<64> doc;
    if (!deserializeJson(doc, payload)) {
      return String((const char*)doc["estado"]) == "on";
    }
  }
  http.end();
  return false;
}

/****************************************************
 * 13) ATUALIZAR OLED
 ****************************************************/
void atualizarOLED() {
  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("Agricultura Intelig.");
  display.println("--------------------");
  display.print("Temp Ar: "); display.print(tempAr,1); display.println("C");
  display.print("Solo:    "); display.println(soloPercent > 60 ? "SECO" : "OK");
  display.print("Chuva:   "); display.println(chuvaPercent > 60 ? "SIM" : "NAO");
  display.print("Bomba:   "); display.println(ligarBomba ? "ON" : "OFF");
  display.display();
}

/****************************************************
 * 14) SETUP
 ****************************************************/
void setup() {
  Serial.begin(115200);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) { delay(300); Serial.print("."); }
  Serial.println("\nWiFi OK | IP: " + WiFi.localIP().toString());

  Wire.begin(PIN_OLED_SDA, PIN_OLED_SCL);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0,0);
  display.println("WoT Agri v1.0");
  display.println("A iniciar...");
  display.display();

  dht.begin();
  ds18b20.begin();
  pinMode(PIN_RELE,   OUTPUT);
  pinMode(PIN_PIR,    INPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_RELE,   HIGH);
  digitalWrite(PIN_BUZZER, LOW);

  if (USAR_MQTT) {
    mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
    mqttClient.setCallback(mqttCallback);
    mqttClient.setKeepAlive(30);
    conectarMQTT();
  }
}

/****************************************************
 * 15) LOOP PRINCIPAL
 ****************************************************/
void loop() {
  if (USAR_MQTT && !mqttClient.connected()) {
    unsigned long now = millis();
    if (now - lastMqttRe > MQTT_RECONNECT) {
      lastMqttRe = now;
      conectarMQTT();
    }
  }

  mqttClient.loop();

  unsigned long now = millis();
  if (now - lastRead >= INTERVALO) {
    lastRead = now;

    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t)) tempAr    = t;
    if (!isnan(h)) umidadeAr = h;

    ds18b20.requestTemperatures();
    float ts = ds18b20.getTempCByIndex(0);
    if (ts != DEVICE_DISCONNECTED_C) tempSolo = ts;

    soloPercent  = (analogRead(PIN_SOLO)  / 4095.0) * 100.0;
    chuvaPercent = 100.0 - ((analogRead(PIN_CHUVA) / 4095.0) * 100.0);

    bool soloSeco        = soloPercent > 60;
    bool chovendo        = chuvaPercent > 60;
    bool temperaturaAlta = tempAr > 30;
    bool bombaAuto       = soloSeco && !chovendo && temperaturaAlta;

    if (!USAR_MQTT) bombaRemota = lerComandoHTTP();
    ligarBomba = bombaRemota || bombaAuto;
    digitalWrite(PIN_RELE, ligarBomba ? LOW : HIGH);

    if (digitalRead(PIN_PIR)) {
      digitalWrite(PIN_BUZZER, HIGH);
      delay(50);
      digitalWrite(PIN_BUZZER, LOW);
    }

    publicarMQTT();
    enviarHTTP();
    atualizarOLED();

    Serial.printf("T=%.1f°C H=%.1f%% Solo=%.1f%% Chuva=%.1f%% Bomba=%s\n",
      tempAr, umidadeAr, soloPercent, chuvaPercent, ligarBomba?"ON":"OFF");
  }
}

