"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  getOrCreateStaffTrackingDeviceId,
  getStaffTrackingDeviceLabel,
} from "@/lib/staff-client-device-id";

const MODEL_PATH = "/face-models/model";

export default function FaceLogin({
  onCancel,
  onError,
}: {
  onCancel?: () => void;
  onError?: (msg: string) => void;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "scanning" | "success" | "error">("loading");
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const router = useRouter();

  const reportError = useCallback(
    (msg: string) => {
      setError(msg);
      setStatus("error");
      onError?.(msg);
    },
    [onError]
  );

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
          reportError(err instanceof Error ? err.message : "Failed to initialize camera");
        }
      }
    }

    init();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [reportError]);

  const handleScan = async () => {
    if (status !== "ready" || !videoRef.current) return;

    setStatus("scanning");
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

      const res = await fetch("/api/auth/face-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faceDescriptor: descriptor,
          deviceId: getOrCreateStaffTrackingDeviceId(),
          deviceLabel: getStaffTrackingDeviceLabel(),
        }),
        credentials: "include",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Face not recognized");
        setStatus("ready");
        return;
      }

      setStatus("success");
      const role = String(data.role ?? "").toUpperCase();
      if (role === "SUPER_ADMIN") router.push("/admin/dashboard");
      else if (role === "OWNER" || role === "SHOP_ADMIN") router.push("/dashboard");
      else if (role === "STAFF") router.push("/staff/pos");
      else router.push("/staff/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed");
      setStatus("ready");
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative aspect-video max-w-sm mx-auto rounded-lg overflow-hidden bg-slate-800 border border-slate-600">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
        />
        {status === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
            <span className="text-slate-400">Loading camera…</span>
          </div>
        )}
        {status === "scanning" && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80">
            <span className="text-emerald-400">Verifying face…</span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg px-3 py-2 text-sm bg-rose-500/20 text-rose-300">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleScan}
          disabled={status !== "ready"}
          className="flex-1 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {status === "ready" ? "Scan Face & Login" : status === "scanning" ? "Verifying…" : "Scan Face & Login"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-3 rounded-lg border border-slate-600 text-slate-400 hover:text-white hover:border-slate-500 transition-all"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
