"use client";

import { useState, useRef, useEffect, useCallback } from "react";

const MODEL_PATH = "/face-models/model";

export default function FaceRegister({
  staffId,
  staffName,
  onSuccess,
  onCancel,
}: {
  staffId: number;
  staffName: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "capturing" | "success" | "error">("loading");
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const faceapi = (await import("@vladmandic/face-api")).default;
        await faceapi.nets.tinyFaceDetector.load(MODEL_PATH);
        await faceapi.nets.faceLandmark68Net.load(MODEL_PATH);
        await faceapi.nets.faceRecognitionNet.load(MODEL_PATH);
        if (cancelled) return;

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 640, height: 480 },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setStatus("ready");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to initialize camera");
          setStatus("error");
        }
      }
    }

    init();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const handleCapture = async () => {
    if (status !== "ready" || !videoRef.current) return;

    setStatus("capturing");
    setError("");

    try {
      const faceapi = (await import("@vladmandic/face-api")).default;
      const video = videoRef.current;

      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setError("No face detected. Please look at the camera.");
        setStatus("ready");
        return;
      }

      const descriptor = Array.from(detection.descriptor);

      const res = await fetch(`/api/staff/${staffId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ faceData: descriptor }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to register face");
        setStatus("ready");
        return;
      }

      setStatus("success");
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Capture failed");
      setStatus("ready");
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Register face for {staffName}</p>
      <div className="relative aspect-video max-w-sm mx-auto rounded-lg overflow-hidden bg-slate-800 border border-slate-600">
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        {status === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
            <span className="text-slate-400">Loading camera…</span>
          </div>
        )}
        {status === "capturing" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
            <span className="text-emerald-400">Capturing…</span>
          </div>
        )}
        {status === "success" && (
          <div className="absolute inset-0 flex items-center justify-center bg-emerald-900/80">
            <span className="text-emerald-300 font-medium">Face registered successfully</span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg px-3 py-2 text-sm bg-rose-500/20 text-rose-300">{error}</div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleCapture}
          disabled={status !== "ready"}
          className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all disabled:opacity-50"
        >
          {status === "ready" ? "Capture & Register" : status === "capturing" ? "Capturing…" : "Capture & Register"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 text-sm"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
