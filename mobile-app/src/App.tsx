import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { TensorflowModel } from "react-native-fast-tflite";
import { initPokedexDb } from "./db/pokedexRepo";
import { loadPokemonModel } from "./ml/classifier";
import { ScannerScreen } from "./components/ScannerScreen";

export default function App() {
  const [model, setModel] = useState<TensorflowModel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        await initPokedexDb();
        const loadedModel = await loadPokemonModel();
        setModel(loadedModel);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Initialization failed");
      }
    })();
  }, []);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }

  if (!model) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#ef4444" />
        <Text style={styles.loading}>Booting Offline Pokédex (Gen 1–9)...</Text>
      </View>
    );
  }

  return <ScannerScreen model={model} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#111" },
  loading: { color: "#fff", marginTop: 12 },
  error: { color: "#ef4444", padding: 20, textAlign: "center" },
});
