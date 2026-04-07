"use client";

import { useState, useRef } from "react";

type CartItem = {
  id: number;
  name: string;
  price: number;
  qty: number;
};

export default function StaffPOS() {
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
  };

  const clearSearch = () => setSearch("");

  const addItem = (name = "Sample Item") => {
    const item: CartItem = {
      id: Date.now(),
      name,
      price: 100,
      qty: 1,
    };
    setCart((prev) => [...prev, item]);
  };

  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  const startScanner = async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      alert("Camera not supported (use HTTPS)");
      setScanning(false);
    }
  };

  const stopScanner = () => {
    setScanning(false);
    const tracks = (videoRef.current?.srcObject as MediaStream | null)?.getTracks();
    tracks?.forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  return (
    <div className="max-w-md mx-auto bg-white min-h-screen p-3 pb-28">
      {/* TOP */}
      <div className="flex justify-between items-center mb-3">
        <h1 className="font-bold text-lg">Staff POS</h1>
        <span className="text-green-600 text-sm">● Online</span>
      </div>

      {/* SEARCH */}
      <div className="relative mb-3">
        <input
          value={search}
          onChange={handleSearch}
          placeholder="Search item or scan barcode"
          className="w-full border-2 rounded-xl p-3 pr-10"
        />
        {search && (
          <button onClick={clearSearch} className="absolute right-3 top-3" aria-label="Clear search">
            ✖
          </button>
        )}
      </div>

      {/* ACTION BUTTONS */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={startScanner}
          className="w-1/2 bg-green-100 border border-green-500 p-3 rounded-xl"
        >
          Scan Barcode
        </button>
        <button onClick={() => addItem()} className="w-1/2 bg-black text-white p-3 rounded-xl">
          Add Item
        </button>
      </div>

      {/* CATEGORIES */}
      <div className="flex gap-2 overflow-x-auto mb-3">
        {["Charger", "Cable", "Glass", "Earbuds"].map((c) => (
          <button key={c} onClick={() => addItem(c)} className="px-3 py-2 border rounded-xl">
            + {c}
          </button>
        ))}
      </div>

      {/* CART */}
      <div className="mb-24">
        <h2 className="font-semibold mb-2">Cart</h2>

        {cart.length === 0 ? (
          <p className="text-gray-400 text-center">No items — search or scan.</p>
        ) : (
          cart.map((item) => (
            <div key={item.id} className="flex justify-between border-b py-2">
              <span>{item.name}</span>
              <span>Rs {item.price}</span>
            </div>
          ))
        )}
      </div>

      {/* SCANNER MODAL */}
      {scanning && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <video ref={videoRef} autoPlay playsInline className="flex-1 object-cover" />
          <button onClick={stopScanner} className="bg-white p-4">
            Stop
          </button>
        </div>
      )}

      {/* TOTAL + BUTTON */}
      <div className="fixed bottom-0 left-0 w-full bg-white p-3 border-t">
        <div className="mx-auto max-w-md">
          <div className="flex justify-between mb-2">
            <span>Total</span>
            <span>Rs {total}</span>
          </div>
          <button className="w-full bg-green-600 text-white p-3 rounded-xl">Complete Sale</button>
        </div>
      </div>
    </div>
  );
}
