from .finbert_scorer import finbert
from .vader_scorer import score_texts as vader_score


def score(texts: list, context: str) -> list:
    if context == 'financial':
        return finbert.score(texts)
    return vader_score(texts)
