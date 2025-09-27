import React from 'react';
import * as Switches from "@radix-ui/react-switch";
import { db } from "../firebase";
import { ref, set } from "firebase/database";

type SwitchData = {
  dbFieldName: string;
  id: number;
  name: string;
  type: string;
  mode: string;
  isOn: boolean;
};

type SwitchProps = {
  data: SwitchData;
  setSwitches: React.Dispatch<React.SetStateAction<SwitchData[]>>;
};

const Switch = ({ data, setSwitches }: SwitchProps) => {
  const updateField = (field: keyof SwitchData, value: any) => {
    // Update local state
    setSwitches(prev =>
      prev.map(sw =>
        sw.dbFieldName === data.dbFieldName ? { ...sw, [field]: value } : sw
      )
    );

    // Update Firebase DB
    set(ref(db, `${data.dbFieldName}/${field}`), value);
  };

  return (
    <div className="p-4 rounded-xl   shadow-xl border border-indigo-900 bg-gray-900 flex flex-col gap-4 mx-5 sm:mx-0 ">
      {/* Name */}
      <input
        type="text"
        className="text-xl font-semibold text-gray-200"
        value={data.name}
        onChange={(e) => updateField("name", e.target.value)}
      />

      {/* Type */}
      <div className="flex items-center justify-between">
        <span className="font-medium text-gray-100">Type:</span>
        <select
          value={data.type}
          onChange={(e) => updateField("type", e.target.value)}
          className="px-3 py-1 w-24 rounded-md border border-gray-600 text-gray-200 focus:outline-none"
        >
          <option value="light">Light</option>
          <option value="fan">Fan</option>
        </select>
      </div>

      {/* Mode */}
      <div className="flex items-center justify-between">
        <span className="font-medium text-gray-100">Mode:</span>
        <select
          value={data.mode}
          onChange={(e) => updateField("mode", e.target.value)}
          className="px-3 py-1 w-24 rounded-md border border-gray-600 text-gray-200 focus:outline-none"
        >
          <option value="manual">manual</option>
          <option value="auto">auto</option>
        </select>
      </div>

      {/* Switch */}
    {data.mode === "manual" && (
        <div className="flex justify-center">
        <Switches.Root
          checked={data.isOn}
          onCheckedChange={(checked) => updateField("isOn", checked)}
          className="w-12 h-6 bg-gray-400 rounded-full relative data-[state=checked]:bg-blue-500"
        >
          <Switches.Thumb className="block w-5 h-5 bg-white rounded-full transition-transform translate-x-0.5 data-[state=checked]:translate-x-6" />
        </Switches.Root>
      </div>
    )}
    </div>
  );
};

export default Switch;
