"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface TelemetryGraphData {
  elapsed: number;
  speed: number;
  rpm: number;
  lateralG: number;
  longitudinalG: number;
}

interface TelemetryGraphProps {
  graphData: TelemetryGraphData[];
}

export default function TelemetryGraph({ graphData }: TelemetryGraphProps) {
  return (
    <div className="w-full h-100 rounded-xl pt-5">
      <ResponsiveContainer width="100%" height="90%">
        <LineChart
          data={graphData}
          margin={{
            top: 10,
            right: 0,
            left: 0,
            bottom: 0,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />

          {/* X축 */}
          <XAxis
            dataKey="elapsed"
            stroke="#a1a1aa"
            tickFormatter={(value) => `${value.toFixed(1)}s`}
          />

          {/* Speed Y축 */}
          <YAxis yAxisId="speed" orientation="left" stroke="#38bdf8" />

          {/* RPM Y축 */}
          <YAxis yAxisId="rpm" orientation="right" stroke="#facc15" />

          {/* G-Force Y축 */}
          <YAxis yAxisId="gforce" orientation="left" width={0} hide />

          {/* Tooltip */}
          <Tooltip
            contentStyle={{
              backgroundColor: "#18181b",
              border: "1px solid #3f3f46",
              borderRadius: "8px",
              color: "#fff",
            }}
          />

          {/* Legend */}
          <Legend />

          {/* Speed */}
          <Line
            yAxisId="speed"
            type="monotone"
            dataKey="speed"
            name="속도"
            stroke="#38bdf8"
            dot={false}
            isAnimationActive={false}
          />

          {/* RPM */}
          <Line
            yAxisId="rpm"
            type="monotone"
            dataKey="rpm"
            name="RPM"
            stroke="#facc15"
            dot={false}
            isAnimationActive={false}
          />

          {/* Lateral G */}
          <Line
            yAxisId="gforce"
            type="monotone"
            dataKey="lateralG"
            name="횡가속도"
            stroke="#4ade80"
            dot={false}
            isAnimationActive={false}
          />

          {/* Longitudinal G */}
          <Line
            yAxisId="gforce"
            type="monotone"
            dataKey="longitudinalG"
            name="종방향 G"
            stroke="#f87171"
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
