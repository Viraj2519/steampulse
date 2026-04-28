from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

_analyzer = SentimentIntensityAnalyzer()


def score_texts(texts: list) -> list:
    results = []
    for text in texts:
        scores = _analyzer.polarity_scores(text)
        compound = round(scores['compound'], 4)
        if compound >= 0.05:
            label = 'positive'
        elif compound <= -0.05:
            label = 'negative'
        else:
            label = 'neutral'
        results.append({
            'score': compound,
            'label': label,
            'confidence': round(abs(compound), 4),
        })
    return results
