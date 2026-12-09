import json
from pathlib import Path
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms
import timm
import ai_edge_torch

DATA_DIR = Path("dataset")
OUT_DIR = Path("../mobile-app/assets/ml")
OUT_DIR.mkdir(parents=True, exist_ok=True)

IMG_SIZE = 224
BATCH_SIZE = 64
EPOCHS = 12
LR = 3e-4


def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    train_tfms = transforms.Compose([
        transforms.RandomResizedCrop(IMG_SIZE, scale=(0.75, 1.0)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.ColorJitter(brightness=0.25, contrast=0.25, saturation=0.2),
        transforms.RandomRotation(15),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    val_tfms = transforms.Compose([
        transforms.Resize((IMG_SIZE, IMG_SIZE)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    train_ds = datasets.ImageFolder(DATA_DIR / "train", transform=train_tfms)
    val_ds = datasets.ImageFolder(DATA_DIR / "val", transform=val_tfms)

    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=4)
    val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=4)

    num_classes = len(train_ds.classes)
    model = timm.create_model("mobilenetv3_small_100", pretrained=True, num_classes=num_classes)
    model.to(device)

    criterion = nn.CrossEntropyLoss(label_smoothing=0.1)
    optimizer = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=1e-2)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)

    best_acc = 0.0
    best_weights = None

    for epoch in range(1, EPOCHS + 1):
        model.train()
        for imgs, labels in train_loader:
            imgs, labels = imgs.to(device), labels.to(device)
            optimizer.zero_grad()
            loss = criterion(model(imgs), labels)
            loss.backward()
            optimizer.step()
        scheduler.step()

        model.eval()
        correct, total = 0, 0
        with torch.no_grad():
            for imgs, labels in val_loader:
                imgs, labels = imgs.to(device), labels.to(device)
                preds = model(imgs).argmax(dim=1)
                correct += (preds == labels).sum().item()
                total += labels.size(0)

        acc = correct / max(total, 1)
        print(f"Epoch {epoch:02d}/{EPOCHS:02d} | Val Top-1 Acc: {acc:.4f}")
        if acc >= best_acc:
            best_acc = acc
            best_weights = {k: v.cpu() for k, v in model.state_dict().items()}

    export_model = timm.create_model("mobilenetv3_small_100", pretrained=False, num_classes=num_classes)
    export_model.load_state_dict(best_weights)
    export_model.eval()

    sample_input = (torch.randn(1, 3, IMG_SIZE, IMG_SIZE),)
    edge_model = ai_edge_torch.convert(export_model, sample_input)
    tflite_path = OUT_DIR / "pokemon_mobilenet.tflite"
    edge_model.export(str(tflite_path))

    labels_map = []
    for idx, folder_name in enumerate(train_ds.classes):
        dex_str, raw_name = folder_name.split("_", 1)
        labels_map.append({
            "index": idx,
            "dexNumber": int(dex_str),
            "name": raw_name.replace("-", " ").title(),
        })

    with open(OUT_DIR / "labels.json", "w", encoding="utf-8") as f:
        json.dump(labels_map, f, indent=2)

    print(f"Exported {num_classes}-class model to {tflite_path} (Best Val Acc: {best_acc:.4f})")


if __name__ == "__main__":
    main()
