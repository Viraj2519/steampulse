import torch
from transformers import BertTokenizer, BertForSequenceClassification
from threading import Lock

# ProsusAI/finbert label order: 0=positive, 1=negative, 2=neutral
_LABELS = ['positive', 'negative', 'neutral']


class FinBertScorer:
    def __init__(self):
        self._model = None
        self._tokenizer = None
        self._lock = Lock()
        self._ready = False

    def _load(self):
        with self._lock:
            if self._ready:
                return
            print('[FinBERT] Loading model — first load may take 10-30s...', flush=True)
            self._tokenizer = BertTokenizer.from_pretrained('ProsusAI/finbert')
            self._model = BertForSequenceClassification.from_pretrained('ProsusAI/finbert')
            self._model.eval()
            self._ready = True
            print('[FinBERT] Ready.', flush=True)

    def score(self, texts: list) -> list:
        if not self._ready:
            self._load()

        results = []
        for text in texts:
            inputs = self._tokenizer(
                text,
                return_tensors='pt',
                truncation=True,
                max_length=512,
                padding=True,
            )
            with torch.no_grad():
                logits = self._model(**inputs).logits

            probs = torch.softmax(logits, dim=1)[0].tolist()
            pos, neg = probs[0], probs[1]
            label = _LABELS[probs.index(max(probs))]
            score = round(pos - neg, 4)
            confidence = round(max(probs), 4)
            results.append({'score': score, 'label': label, 'confidence': confidence})

        return results


finbert = FinBertScorer()
