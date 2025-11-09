import React, { useEffect, useRef, useState } from "react";

/**
 * SpeechInput
 * Props:
 * - name, value, onChange (like normal input)
 * - placeholder, id, className, type
 * - mode: "email" | "text" | "password"  (affects normalization)
 *
 * Usage:
 * <SpeechInput name="email" value={email} onChange={this.handleChange} mode="email" />
 */
export default function SpeechInput({
  value,
  onChange,
  placeholder = "",
  id,
  name,
  className = "",
  type = "text",
  mode = "text", // default mode is text
  style = {}
}) {
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    // rec.lang = "en-IN"; // uncomment if you want Indian English
    rec.lang = "en-US";
    recognitionRef.current = rec;

    rec.onresult = (event) => {
      const transcript = (event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript) || "";
      let normalized = transcript.trim();

      if (mode === "email") {
        normalized = normalizeSpokenEmail(normalized);
      } else if (mode === "password") {
        normalized = normalizeSpokenPassword(normalized);
      } else {
        normalized = normalizeSpokenText(normalized);
      }

      if (onChange && typeof onChange === "function") {
        onChange({ target: { name: name, value: normalized } });
      }
    };

    rec.onerror = (err) => {
      console.error("Speech recognition error:", err);
    };

    rec.onend = () => {
      setListening(false);
    };

    return () => {
      try { rec.stop(); } catch (e) {}
    };
  }, [onChange, name, mode]);

  function toggleListening() {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (listening) {
      rec.stop();
      setListening(false);
    } else {
      try {
        rec.start();
        setListening(true);
      } catch (e) {
        console.error("Could not start recognition", e);
      }
    }
  }

  function normalizeSpokenEmail(text) {
    if (!text) return "";
    let s = text.toLowerCase().trim();
    s = s.replace(/\s+at\s+| at |@/g, "@");
    s = s.replace(/\s+dot\s+| dot |(\s*\.\s*)/g, ".");
    s = s.replace(/\s+underscore\s+| underscore |_/g, "_");
    s = s.replace(/\s+dash\s+| dash |-/g, "-");
    s = s.replace(/\s+plus\s+| plus |\+/g, "+");
    s = s.replace(/\s+/g, "");
    return s;
  }

  function normalizeSpokenText(text) {
    // preserve words & spaces, but collapse multiple spaces
    if (!text) return "";
    return text.replace(/\s+/g, " ").trim();
  }

  function normalizeSpokenPassword(text) {
    // Passwords are tricky. We'll:
    // - remove spaces (most typed passwords don't have spaces)
    // - map common spoken words to symbols for convenience
    //   e.g., "at" -> "@", "dot"->".", "underscore" -> "_"
    if (!text) return "";
    let s = text.toLowerCase().trim();

    // allow users to speak "at" and "dot" inside passwords
    s = s.replace(/\s+at\s+| at |@/g, "@");
    s = s.replace(/\s+dot\s+| dot |(\s*\.\s*)/g, ".");
    s = s.replace(/\s+underscore\s+| underscore |_/g, "_");
    s = s.replace(/\s+dash\s+| dash |-/g, "-");
    s = s.replace(/\s+plus\s+| plus |\+/g, "+");

    // finally remove remaining spaces
    s = s.replace(/\s+/g, "");
    return s;
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", ...style }}>
      <input
        id={id}
        name={name}
        className={className}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        style={{ flex: 1 }}
        type={type}
        autoComplete={type === "password" ? "current-password" : undefined}
      />
      { !supported ? (
        <button title="Speech not supported" disabled style={{ cursor: "not-allowed" }}>🎤</button>
      ) : (
        <button
          type="button"
          onClick={toggleListening}
          title={listening ? "Stop listening" : "Speak"}
          style={{
            padding: "6px 8px",
            borderRadius: 6,
            border: "1px solid #ccc",
            background: listening ? "#f44336" : "#fff",
            color: listening ? "#fff" : "#000",
            cursor: "pointer"
          }}
        >
          {listening ? "● REC" : "🎤"}
        </button>
      )}
    </div>
  );
}
