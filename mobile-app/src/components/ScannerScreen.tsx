              ? `#${String(entry.dex_number).padStart(4, "0")} ${entry.name} (Gen ${entry.generation})`
              : "Point camera or pick a photo (Gen 1–9)"}
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={handlePickFromGallery}
            >
              <Text style={styles.toggleText}>Gallery</Text>
            </TouchableOpacity>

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
  stats: { color: "#60a5fa", marginTop: 10, fontSize: 12, fontWeight: "600" },
  candidates: { color: "#6b7280", marginTop: 10, fontSize: 12 },
});
