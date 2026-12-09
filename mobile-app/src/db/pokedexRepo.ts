import * as SQLite from "expo-sqlite";
import * as FileSystem from "expo-file-system";
import { Asset } from "expo-asset";
import { PokemonEntry } from "../types/pokemon";

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function initPokedexDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;

  const sqliteDir = `${FileSystem.documentDirectory}SQLite`;
  const targetPath = `${sqliteDir}/pokedex.db`;

  const dirInfo = await FileSystem.getInfoAsync(sqliteDir);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(sqliteDir, { intermediates: true });
  }

  const fileInfo = await FileSystem.getInfoAsync(targetPath);
  if (!fileInfo.exists) {
    const asset = Asset.fromModule(require("../../assets/db/pokedex.db"));
    await asset.downloadAsync();
    if (!asset.localUri) {
      throw new Error("Failed to resolve bundled pokedex.db asset");
    }
    await FileSystem.copyAsync({
      from: asset.localUri,
      to: targetPath,
    });
  }

  dbInstance = await SQLite.openDatabaseAsync("pokedex.db");
  return dbInstance;
}

export async function getPokemonByDex(dexNumber: number): Promise<PokemonEntry | null> {
  const db = await initPokedexDb();
  const row = await db.getFirstAsync<PokemonEntry>(
    "SELECT * FROM pokemon WHERE dex_number = ? LIMIT 1;",
    [dexNumber]
  );
  return row ?? null;
}

export async function getPokemonByGeneration(generation: number): Promise<PokemonEntry[]> {
  const db = await initPokedexDb();
  return await db.getAllAsync<PokemonEntry>(
    "SELECT * FROM pokemon WHERE generation = ? ORDER BY dex_number ASC;",
    [generation]
  );
}
