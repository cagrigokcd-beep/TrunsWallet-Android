import React, { useEffect, useState } from "react";
import { ShieldCheck, LockKeyhole, Loader2 } from "lucide-react";

const STORAGE_KEY = "trunswallet_pin_verifier_v1";
const enc = new TextEncoder();

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function derive(pin, salt) {
  const material = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, material, 256);
}
function bytesToBase64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}

export default function PinLock({ children }) {
  const [configured, setConfigured] = useState(null);
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("check");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    setConfigured(Boolean(saved));
    setStage(saved ? "unlock" : "create");
  }, []);

  // Re-lock whenever the app is backgrounded; require PIN on return.
  useEffect(() => {
    const lock = () => {
      if (document.visibilityState === "hidden") {
        setUnlocked(false);
        setStage(localStorage.getItem(STORAGE_KEY) ? "unlock" : "create");
        setPin("");
        setConfirm("");
        setError("");
      }
    };
    document.addEventListener("visibilitychange", lock);
    window.addEventListener("pagehide", lock);
    return () => {
      document.removeEventListener("visibilitychange", lock);
      window.removeEventListener("pagehide", lock);
    };
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!/^\\d{6}$/.test(pin)) return setError("6 haneli PIN girin.");
    setBusy(true);
    try {
      if (stage === "create") {
        if (pin !== confirm) {
          setBusy(false);
          return setError("PIN kodları eşleşmiyor.");
        }
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const digest = await derive(pin, salt);
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          salt: bytesToBase64(salt),
          hash: toHex(digest),
        }));
        setConfigured(true);
        setUnlocked(true);
      } else {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
        if (!saved) throw new Error("PIN kaydı bulunamadı. PIN'i yeniden oluşturun.");
        const digest = toHex(await derive(pin, base64ToBytes(saved.salt)));
        if (digest !== saved.hash) throw new Error("PIN hatalı. Tekrar deneyin.");
        setUnlocked(true);
      }
      setPin("");
      setConfirm("");
    } catch (err) {
      setError(err.message || "İşlem tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  if (configured === null) return <div className="min-h-screen bg-background" />;
  if (unlocked) return children;

  return (
    <main className="min-h-screen bg-background flex items-center justify-center px-6 py-10">
      <form onSubmit={submit} className="w-full max-w-sm space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/15 flex items-center justify-center">
          {stage === "create" ? <ShieldCheck className="w-8 h-8 text-primary" /> : <LockKeyhole className="w-8 h-8 text-primary" />}
        </div>
        <div className="text-center space-y-2">
          <div className="flex flex-col items-center gap-3">
            <img src="/trunswallet-icon.svg" alt="TrunsWallet" className="h-20 w-20 rounded-2xl shadow-lg" />
            <h1 className="font-heading text-2xl font-bold">TrunsWallet</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {stage === "create" ? "Cüzdanınızı korumak için 6 haneli PIN oluşturun." : "Devam etmek için 6 haneli PIN kodunuzu girin."}
          </p>
        </div>
        <div className="space-y-3">
          <input aria-label="6 haneli PIN" type="password" inputMode="numeric" autoComplete="off"
            pattern="[0-9]{6}" maxLength={6} value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\\D/g, "").slice(0, 6))}
            placeholder="••••••"
            className="w-full rounded-2xl border border-border bg-card px-4 py-4 text-center text-2xl tracking-[0.6em] outline-none focus:border-primary" />
          {stage === "create" && (
            <input aria-label="PIN tekrar" type="password" inputMode="numeric" autoComplete="off"
              pattern="[0-9]{6}" maxLength={6} value={confirm}
              onChange={(e) => setConfirm(e.target.value.replace(/\\D/g, "").slice(0, 6))}
              placeholder="PIN kodunu tekrar girin"
              className="w-full rounded-2xl border border-border bg-card px-4 py-4 text-center tracking-widest outline-none focus:border-primary" />
          )}
        </div>
        {error && <p role="alert" className="text-sm text-destructive text-center">{error}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-2xl bg-primary py-4 font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : stage === "create" ? "PIN Oluştur ve Devam Et" : "Cüzdanın Kilidini Aç"}
        </button>
        <p className="text-xs text-muted-foreground text-center">
          PIN doğrulaması bu cihazda yapılır; PIN sunucuya gönderilmez. Uygulama arka plana alındığında yeniden kilitlenir. Uygulama verileri silinirse PIN kaydı da silinebilir.
        </p>
      </form>
    </main>
  );
}
