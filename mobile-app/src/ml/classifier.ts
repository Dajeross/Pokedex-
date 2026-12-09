import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system";
import * as jpeg from "jpeg-js";
import { loadTensorflowModel, TensorflowModel } from "react-native-fast-tflite";
import labelsData from "../../assets/ml/labels.json";
import { PredictionCandidate } from "../types/pokemon";

interface LabelItem {
  index: number;
  dexNumber: number;
  name: string;
}

const LABELS = labelsData as LabelItem[];
const IMG_SIZE = 224;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

export async function loadPokemonModel(): Promise<TensorflowModel> {
  return await loadTensorflowModel(
    require("../../assets/ml/pokemon_mobilenet.tflite")
  );
}

export function decodeLogitsTopK(
  logits: Float32Array | number[],
  k = 3
): PredictionCandidate[] {
  "worklet";
  let maxLogit = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    if (logits[i] > maxLogit) maxLogit = logits[i];
  }

  let sumExp = 0;
  const probs = new Float32Array(logits.length);
  for (let i = 0; i < logits.length; i++) {
    const e = Math.exp(logits[i] - maxLogit);
    probs[i] = e;
    sumExp += e;
  }

  const scored: PredictionCandidate[] = [];
  for (let i = 0; i < probs.length; i++) {
    const meta = LABELS[i];
    if (!meta) continue;
    scored.push({
      dexNumber: meta.dexNumber,
      name: meta.name,
      confidence: probs[i] / sumExp,
    });
  }

  scored.sort((a, b) => b.confidence - a.confidence);
  return scored.slice(0, k);
}

export async function classifyImageUri(
  model: TensorflowModel,
  uri: string
): Promise<PredictionCandidate[]> {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: IMG_SIZE, height: IMG_SIZE } }],
    { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG, base64: true }
  );

  let jpegBytes: Uint8Array;
  if (manipulated.base64) {
    const binaryStr = atob(manipulated.base64);
    jpegBytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      jpegBytes[i] = binaryStr.charCodeAt(i);
    }
  } else {
    const b64 = await FileSystem.readAsStringAsync(manipulated.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const binaryStr = atob(b64);
    jpegBytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      jpegBytes[i] = binaryStr.charCodeAt(i);
    }
  }

  const rawImage = jpeg.decode(jpegBytes, { useTArray: true });
  const pixelCount = IMG_SIZE * IMG_SIZE;
  const inputTensor = new Float32Array(pixelCount * 3);

  for (let p = 0; p < pixelCount; p++) {
    const rgbaIdx = p * 4;
    const rgbIdx = p * 3;
    const r = rawImage.data[rgbaIdx] / 255;
    const g = rawImage.data[rgbaIdx + 1] / 255;
    const b = rawImage.data[rgbaIdx + 2] / 255;

    inputTensor[rgbIdx] = (r - MEAN[0]) / STD[0];
    inputTensor[rgbIdx + 1] = (g - MEAN[1]) / STD[1];
    inputTensor[rgbIdx + 2] = (b - MEAN[2]) / STD[2];
  }

  const outputs = await model.run([inputTensor]);
  const logits = outputs[0] as Float32Array;
  return decodeLogitsTopK(logits, 3);
}
