"use client";

import React, { useEffect, useState } from "react";
import Graph from "@/component/Graphs";
import Switch from "@/component/Switch";
import { db } from "../firebase";
import { ref, onValue } from "firebase/database";

type SwitchData = {
  dbFieldName: string;
  id: number;
  name: string;
  type: string;
  mode: string;
  isOn: boolean;
};

export default function Home() {
  const [switches, setSwitches] = useState<SwitchData[]>([
    { dbFieldName: "Switch1", id: 1, name: "a", type: "light", mode: "manual", isOn: false },
    { dbFieldName: "Switch2", id: 2, name: "sd", type: "fan", mode: "auto", isOn: false },
    { dbFieldName: "Switch3", id: 3, name: "sdv", type: "light", mode: "auto", isOn: false },
    { dbFieldName: "Switch4", id: 4, name: "vsd", type: "fan", mode: "manual", isOn: false },
  ]);

  const [temperatureData, setTemperatureData] = useState<{ timestamp: string; value: number }[]>([]);
const [humidityData, setHumidityData] = useState<{ timestamp: string; value: number }[]>([]);
const [lightData, setLightData] = useState<{ timestamp: string; value: number }[]>([]);


  useEffect(() => {
    // Listen to each switch in Firebase
    switches.forEach(sw => {
      const switchRef = ref(db, sw.dbFieldName);
      onValue(switchRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setSwitches(prev =>
            prev.map(p => p.dbFieldName === sw.dbFieldName ? { ...p, ...data } : p)
          );
        }
      });
    });
  }, []);

  useEffect(() => {
  const fetchSensor = (path: string, setState: any) => {
    const sensorRef = ref(db, path);
    onValue(sensorRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const now = new Date();
        const twelveHoursAgo = new Date(now.getTime() - 12 * 60 * 60 * 1000);

        const readings = Object.values(data)
          .map((item: any) => ({
            value: path === "Sensor/LDR" ? item.light : item.temperature ?? item.humidity ?? 0,
            timestamp: item.timestamp,
          }))
          .filter((item) => {
            const ts = new Date(item.timestamp);
            return ts >= twelveHoursAgo && ts <= now;
          });

        readings.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        setState(readings);
      }
    });
  };

const fetchDHT = () => {
    const sensorRef = ref(db, "Sensor/DHT11");
    onValue(sensorRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) return;

      const now = new Date();
      const twelveHoursAgo = new Date(now.getTime() - 12 * 60 * 60 * 1000);

      const tempData: { timestamp: string; value: number }[] = [];
      const humData: { timestamp: string; value: number }[] = [];

      Object.values(data).forEach((item: any) => {
        const ts = new Date(item.timestamp);
        if (ts >= twelveHoursAgo && ts <= now) {
          tempData.push({ timestamp: item.timestamp, value: item.temperature });
          humData.push({ timestamp: item.timestamp, value: item.humidity });
        }
      });

      // Sort by timestamp
      tempData.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      humData.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      setTemperatureData(tempData);
      setHumidityData(humData);
    });
  };

  fetchDHT();


  fetchSensor("Sensor/LDR", setLightData);
}, []);


  return (
    <div>
      <div className="text-center mt-2">
        <span className="text-3xl font-bold text-red-600">Easy</span>
        <span className="text-3xl font-bold">Room</span>
      </div>

      <div className="mt-5">
   <div className="mt-5">
  <Graph target="Temperature" data={temperatureData} />
  <Graph target="Humidity" data={humidityData} />
  <Graph target="Light Level" data={lightData} />
</div>

      </div>

      <div className="flex justify-center items-center">
        <div className="w-full max-w-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {switches.map(sw => (
            <Switch key={sw.id} data={sw} setSwitches={setSwitches} />
          ))}
        </div>
      </div>
    </div>
  );
}
