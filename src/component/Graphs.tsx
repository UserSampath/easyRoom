
import React, { useMemo } from "react";
import { CartesianGrid, Legend, Line, LineChart, XAxis, YAxis } from "recharts";
type GraphProps = {
  target: string;
  data: { timestamp: string; value: number }[];
};
const Graph = ({ target,data }: GraphProps) => {
  console.log(target,data);
const aggregatedData = useMemo(() => {
  const hourMap: { [hour: string]: { sum: number; count: number } } = {};

  data.forEach((item) => {
    const date = new Date(item.timestamp);
    const hourKey = `${date.getHours().toString().padStart(2, "0")}:00`;

    if (!hourMap[hourKey]) hourMap[hourKey] = { sum: 0, count: 0 };

    let value = item.value;
    if (target === "Light Level") {
      // Convert to percentage and round to nearest 100
      value = Math.round((value / 1024) * 100 / 100) * 100;
      // Ensure max is 100
      value = Math.min(value, 100);
    }

    hourMap[hourKey].sum += value;
    hourMap[hourKey].count += 1;
  });

  return Object.keys(hourMap).map((hour) => ({
    timestamp: hour,
    value: hourMap[hour].sum / hourMap[hour].count, // average
  }));
}, [data, target]);


const currentValue = aggregatedData.length ? aggregatedData[aggregatedData.length - 1].value : 0;
  return (
    <div>
      <div className="flex justify-center items-center ">
        <LineChart
          width={500}
          height={230}
          data={aggregatedData}
          margin={{ top: 5, right: 20, bottom: 5, left: 30 }}
        >
          <Legend verticalAlign="top" align="center" />
          <CartesianGrid stroke="#323232" strokeDasharray="5 5" />
          <Line type="monotone" dataKey="value" stroke="blue" name={target} />
          <XAxis dataKey="timestamp" />
          <YAxis width="auto" />
          <text
            x={430}
            y={20}
            textAnchor="middle"
            className="text-sm"
            fill="gray"
          >

            Current: {currentValue.toFixed(1)} {target === "Temperature" ? "°C" : target === "Humidity" ? "%" : "%" }
            {/* Current: {data[data.length - 1].value}°C */}
          </text>
        </LineChart>
      </div>
    </div>
  );
};

export default Graph;
