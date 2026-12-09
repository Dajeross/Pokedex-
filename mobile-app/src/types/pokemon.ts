export interface PokemonEntry {
  dex_number: number;
  generation: number;
  name: string;
  type_primary: string;
  type_secondary: string | null;
  category: string;
  height_m: number;
  weight_kg: number;
  description: string;
  hp: number;
  attack: number;
  defense: number;
  sp_attack: number;
  sp_defense: number;
  speed: number;
}

export interface PredictionCandidate {
  dexNumber: number;
  name: string;
  confidence: number;
}
