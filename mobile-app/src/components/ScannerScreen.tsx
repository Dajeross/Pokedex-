import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

export interface DexEntry {
  id?: number | string;
  name?: string;
  generation: number | string;
  category: string;
  type_primary: string;
  type_secondary?: string | null;
  height_m: number | string;
  weight_kg: number | string;
  description: string;
  hp: number | string;
  attack: number | string;
  defense: number | string;
  sp_attack: number | string;
  sp_defense: number | string;
  speed: number | string;
}

export interface ScanCandidate {
  name: string;
  confidence: number;
}

export interface ScannerScreenProps {
  onLookupEntry?: (candidateName: string) => Promise<DexEntry | null> | DexEntry | null;
  onClassifyFrame?: (uri: string) => Promise<ScanCandidate[]> | ScanCandidate[];
}

export function ScannerScreen({
  onLookupEntry,
  onClassifyFrame,
}: ScannerScreenProps) {
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [selectedPhotoUri, setSelectedPhotoUri] = useState<string | null>(null);
  const [isLiveScan, setIsLiveScan] = useState<boolean>(true);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [entry, setEntry] = useState<DexEntry | null>(null);
  const [candidates, setCandidates] = useState<ScanCandidate[]>([]);

  const runScanCycle = useCallback(
    async (uri?: string) => {
      if (isScanning) return;
      setIsScanning(true);
      try {
        // TODO: Connect your real frame/photo classifier and SQLite lookup here
        const foundCandidates: ScanCandidate[] = onClassifyFrame
          ? await onClassifyFrame(uri ?? "live-frame")
          : [];
        setCandidates(foundCandidates);

        if (foundCandidates.length > 0 && onLookupEntry) {
          const matchedEntry = await onLookupEntry(foundCandidates[0].name);
          setEntry(matchedEntry);
        }
      } finally {
        setIsScanning(false);
      }
    },
    [isScanning, onClassifyFrame, onLookupEntry]
  );

  useEffect(() => {
    if (!isLiveScan || selectedPhotoUri || !permission?.granted) {
      return;
    }

    const interval = setInterval(() => {
      void runScanCycle();
    }, 2000);

    return () => clearInterval(interval);
  }, [isLiveScan, selectedPhotoUri, permission?.granted, runScanCycle]);

  const handleReturnToLiveCamera = useCallback(() => {
    setSelectedPhotoUri(null);
    setIsLiveScan(true);
  }, []);

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#ef4444" />
        <Text style={styles.statusText}>Checking camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.statusText}>Camera permission is required to scan.</Text>
        <TouchableOpacity style={styles.toggleBtn} onPress={requestPermission}>
          <Text style={styles.toggleText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {selectedPhotoUri ? (
        <Image
          source={{ uri: selectedPhotoUri }}
          style={StyleSheet.absoluteFillObject}
          resizeMode="cover"
        />
      ) : (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFillObject}
          facing="back"
        />
      )}

      <View style={styles.reticle} pointerEvents="none" />

      <View style={styles.sheet}>
        <View style={styles.rowBetween}>
          <Text style={styles.dexTitle} numberOfLines={1}>
            {entry?.name ??
              candidates[0]?.name ??
              (isLiveScan ? "Scanning..." : "Paused")}
          </Text>

          <View style={styles.actions}>
            {selectedPhotoUri ? (
              <TouchableOpacity
                style={styles.toggleBtn}
                onPress={handleReturnToLiveCamera}
              >
                <Text style={styles.toggleText}>Live Cam</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.toggleBtn}
                onPress={() => setIsLiveScan((prev) => !prev)}
              >
                <Text style={styles.toggleText}>
                  {isLiveScan ? "Pause" : "Resume"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {entry && (
          <>
            <Text style={styles.meta}>
              Gen {entry.generation} • {entry.category} • {entry.type_primary}
              {entry.type_secondary ? ` / ${entry.type_secondary}` : ""} •{" "}
              {entry.height_m}m / {entry.weight_kg}kg
            </Text>
            <Text style={styles.desc}>{entry.description}</Text>
            <Text style={styles.stats}>
              HP {entry.hp} | ATK {entry.attack} | DEF {entry.defense} | SPA{" "}
              {entry.sp_attack} | SPD {entry.sp_defense} | SPE {entry.speed}
            </Text>
          </>
        )}

        {candidates.length > 0 && (
          <Text style={styles.candidates}>
            Top matches:{" "}
            {candidates
              .map((c) => `${c.name} (${Math.round(c.confidence * 100)}%)`)
              .join(" • ")}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#111",
    gap: 12,
  },
  statusText: { color: "#fff", fontSize: 16 },
  reticle: {
    position: "absolute",
    top: "18%",
    alignSelf: "center",
    width: 240,
    height: 240,
    borderWidth: 2,
    borderColor: "#ef4444",
    borderRadius: 20,
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(18, 20, 26, 0.94)",
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  actions: { flexDirection: "row", gap: 8 },
  dexTitle: { color: "#fff", fontSize: 18, fontWeight: "700", flexShrink: 1 },
  secondaryBtn: {
    backgroundColor: "#374151",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  toggleBtn: {
    backgroundColor: "#ef4444",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  toggleText: { color: "#fff", fontWeight: "600", fontSize: 12 },
  meta: { color: "#9ca3af", marginTop: 6, fontSize: 13 },
  desc: { color: "#e5e7eb", marginTop: 10, fontSize: 14, lineHeight: 20 },
  stats: {
    color: "#60a5fa",
    marginTop: 10,
    fontSize: 12,
    fontWeight: "600",
  },
  candidates: { color: "#6b7280", marginTop: 10, fontSize: 12 },
});
