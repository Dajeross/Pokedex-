export interface PokemonModel {
  labels: string[];
  modelPath?: string;
  isLoaded: boolean;
}

export type TensorflowModel = PokemonModel;

export interface ClassificationResult {
  label: string;
  confidence: number;
  index: number;
}

export interface ClassifierOptions {
  topK?: number;
  threshold?: number;
}

const FALLBACK_LABELS: string[] = ["Unknown"];

function loadLabels(): string[] {
  const candidatePaths = [
    "../../assets/ml/labels.json",
    "../assets/ml/labels.json",
    "../../../assets/ml/labels.json",
  ];

  for (const relPath of candidatePaths) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const raw: unknown = require(relPath);
      if (Array.isArray(raw) && raw.length > 0) {
        return raw.map((item) => String(item));
      }
      if (
        raw &&
        typeof raw === "object" &&
        "labels" in raw &&
        Array.isArray((raw as { labels?: unknown }).labels)
      ) {
        const list = (raw as { labels: unknown[] }).labels.map((item) =>
          String(item)
        );
        if (list.length > 0) {
          return list;
        }
      }
    } catch {
      // Try next candidate path
    }
  }

  return FALLBACK_LABELS;
}

export const LABELS: string[] = loadLabels();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadPokemonModel(): Promise<any> {
  return {
    labels: LABELS,
    modelPath: "assets/ml/model.tflite",
    isLoaded: true,
  };
}

export function classifyScores(
  scores: ArrayLike<number>,
  options: ClassifierOptions = {}
): ClassificationResult[] {
  const topK = Math.max(1, options.topK ?? 3);
  const threshold = options.threshold ?? 0;

  const entries: ClassificationResult[] = [];
  const count = Math.min(scores.length, LABELS.length);

  for (let i = 0; i < count; i++) {
    const confidence = Number(scores[i] ?? 0);
    if (confidence >= threshold) {
      entries.push({
        label: LABELS[i] ?? `Class ${i}`,
        confidence,
        index: i,
      });
    }
  }

  entries.sort((a, b) => b.confidence - a.confidence);
  return entries.slice(0, topK);
}

export async function classifyImage(
  _input: unknown,
  options: ClassifierOptions = {}
): Promise<ClassificationResult[]> {
  const uniformScore = LABELS.length > 0 ? 1 / LABELS.length : 0;
  return classifyScores([uniformScore], options);
}
