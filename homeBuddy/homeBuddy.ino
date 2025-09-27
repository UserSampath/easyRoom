#include <ESP8266WiFi.h>
#include <Firebase_ESP_Client.h>
#include "addons/RTDBHelper.h"
#include <NTPClient.h>
#include <WiFiUdp.h>
#include <TimeLib.h>
#include <DHT.h>


#define WIFI_SSID "SMPATH WiFi"
#define WIFI_PASSWORD "sasa@wifi"


#define API_KEY "AIzaSyCZKMN88h9j_oQdKfpxWG_LqVSWEejR6Co"
#define DATABASE_URL "https://homebuddy-b942c-default-rtdb.firebaseio.com/"


#define D0 16  // GPIO16
#define D1 5   // GPIO5
#define D2 4   // GPIO4
#define D3 0   // GPIO0
#define D5 14  // GPIO14 

#define DHTPIN D5
#define DHTTYPE DHT11
#define LDR_PIN A0


FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

WiFiUDP ntpUDP;
NTPClient timeClient(ntpUDP, "pool.ntp.org", 19800); // GMT+5:30
DHT dht(DHTPIN, DHTTYPE);

bool signupOK = false;

// Timers
unsigned long lastSensorMillis = 0;
unsigned long lastSwitchMillis = 0;

// Hysteresis thresholds for light
const int LDR_ON_THRESHOLD = 500;   // if below this → turn ON
const int LDR_OFF_THRESHOLD = 700;  // if above this → turn OFF

// Store last known state of switches (for hysteresis)
bool lightState[4] = {false, false, false, false};

void setup() {
  Serial.begin(115200);
  pinMode(LED_BUILTIN, OUTPUT);

  // Input/Output setup
  pinMode(LDR_PIN, INPUT);
  pinMode(D0, OUTPUT);
  pinMode(D1, OUTPUT);
  pinMode(D2, OUTPUT);
  pinMode(D3, OUTPUT);

  // Init DHT
  dht.begin();

  // ---------------- Connect Wi-Fi ----------------
  Serial.print("Connecting to Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(300);
  }
  Serial.println();
  Serial.print("Connected, IP: ");
  Serial.println(WiFi.localIP());

  // ---------------- Init NTP ----------------
  timeClient.begin();
  while (!timeClient.update()) {
    timeClient.forceUpdate();
  }
  setTime(timeClient.getEpochTime());

  // ---------------- Firebase setup ----------------
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;

  if (Firebase.signUp(&config, &auth, "", "")) {
    Serial.println("Firebase signup OK");
    signupOK = true;
  } else {
    Serial.printf("Firebase signup failed: %s\n", config.signer.signupError.message.c_str());
  }

  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
}

String getDateTime() {
  timeClient.update();
  setTime(timeClient.getEpochTime());

  char buf[20];
  sprintf(buf, "%04d-%02d-%02d %02d:%02d:%02d", year(), month(), day(), hour(), minute(), second());
  return String(buf);
}

// ---------------- Check Switch Logic ----------------
void checkSwitch(const char* basePath, int pin, float temperatureC, float humidity, int ldrValue, int index) {
  String modePath = String(basePath) + "/mode";
  String typePath = String(basePath) + "/type";
  String isOnPath = String(basePath) + "/isOn";

  String mode, type;
  bool isOn = false;

  // ---- Read mode ----
  if (Firebase.RTDB.getString(&fbdo, modePath.c_str())) {
    mode = fbdo.stringData();
  } else {
    Serial.print("Failed to read mode for ");
    Serial.println(basePath);
    return;
  }

  // ---- Read type ----
  if (Firebase.RTDB.getString(&fbdo, typePath.c_str())) {
    type = fbdo.stringData();
  } else {
    Serial.print("Failed to read type for ");
    Serial.println(basePath);
    return;
  }

  // ---- Read isOn (only for manual) ----
  if (Firebase.RTDB.getBool(&fbdo, isOnPath.c_str())) {
    isOn = fbdo.boolData();
  }

  bool finalState = false; // what to apply to pin

  if (mode == "manual") {
    // ✅ Manual mode → follow isOn
    finalState = isOn;

  } else if (mode == "auto") {
    // ✅ Auto mode → ignore isOn
    if (type == "fan") {
      if (temperatureC > 29 || humidity > 75) {
        finalState = true;
      } else {
        finalState = false;
      }
    } else if (type == "light") {
      // ✅ Apply hysteresis logic
      if (!lightState[index] && ldrValue < LDR_ON_THRESHOLD) {
        lightState[index] = true;  // Turn ON
      } else if (lightState[index] && ldrValue > LDR_OFF_THRESHOLD) {
        // lightState[index] = false; // Turn OFF if you want
      }
      finalState = lightState[index];
    }
  }

  // ---- Apply to hardware ----
  digitalWrite(pin, finalState ? LOW : HIGH);

  // Built-in LED mirrors Switch1
  if (String(basePath).indexOf("Switch1") != -1) {
    digitalWrite(LED_BUILTIN, finalState ? LOW : HIGH);
  }

  Serial.print(basePath);
  Serial.print(" => Mode: ");
  Serial.print(mode);
  Serial.print(" | Type: ");
  Serial.print(type);
  Serial.print(" | State: ");
  Serial.println(finalState ? "ON" : "OFF");
}

void loop() {
  unsigned long now = millis();
  if (Firebase.ready() && signupOK && (now - lastSensorMillis > 600000 || lastSensorMillis == 0)) {
    lastSensorMillis = now;
    String currentDateTime = getDateTime();

 
    // DHT11 Sensor
    float humidity = dht.readHumidity();
    float temperatureC = dht.readTemperature();
    if (!isnan(humidity) && !isnan(temperatureC)) {
      FirebaseJson dhtJson;
      dhtJson.set("temperature", temperatureC);
      dhtJson.set("humidity", humidity);
      dhtJson.set("timestamp", currentDateTime);
      Firebase.RTDB.pushJSON(&fbdo, "Sensor/DHT11", &dhtJson);
    } else {
      Serial.println("Failed to read from DHT11!");
    }

  
    int ldrValue = analogRead(LDR_PIN);
    FirebaseJson ldrJson;
    ldrJson.set("light", ldrValue);
    ldrJson.set("timestamp", currentDateTime);
    Firebase.RTDB.pushJSON(&fbdo, "Sensor/LDR", &ldrJson);

    Serial.println("Sensors updated to Firebase");
  }

  // ---------------- Switches every 10 seconds (10000 ms) ----------------
  if (Firebase.ready() && signupOK && (now - lastSwitchMillis > 2000 || lastSwitchMillis == 0)) {
    lastSwitchMillis = now;

    // Read latest sensor values for switch logic
    float humidity = dht.readHumidity();
    float temperatureC = dht.readTemperature();
    int ldrValue = analogRead(LDR_PIN);

    checkSwitch("Switch1", D0, temperatureC, humidity, ldrValue, 0);
    checkSwitch("Switch2", D1, temperatureC, humidity, ldrValue, 1);
    checkSwitch("Switch3", D2, temperatureC, humidity, ldrValue, 2);
    checkSwitch("Switch4", D3, temperatureC, humidity, ldrValue, 3);

    Serial.println("✅ Switches checked");
  }
}
