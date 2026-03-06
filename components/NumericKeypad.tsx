"use client";

interface NumericKeypadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
}

const KEYS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["", "0", "⌫"],
];

export default function NumericKeypad({ onDigit, onBackspace }: NumericKeypadProps) {
  const handleKeyPress = (key: string) => {
    if (key === "⌫") {
      onBackspace();
    } else if (key !== "") {
      onDigit(key);
    }
  };

  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-[280px] mx-auto">
      {KEYS.flat().map((key, index) => (
        <button
          key={index}
          onClick={() => handleKeyPress(key)}
          disabled={key === ""}
          className={`
            aspect-square rounded-2xl text-2xl sm:text-3xl font-semibold
            transition-all duration-200 active:scale-95
            ${
              key === ""
                ? "invisible"
                : "bg-slate-700/80 text-white hover:bg-slate-600 active:bg-slate-500 shadow-lg"
            }
          `}
        >
          {key}
        </button>
      ))}
    </div>
  );
}
