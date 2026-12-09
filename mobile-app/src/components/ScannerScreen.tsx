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
      
