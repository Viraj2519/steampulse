from flask import Blueprint, request, jsonify
from ..models.router import score

score_bp = Blueprint('score', __name__)


@score_bp.route('/nlp/score', methods=['POST'])
def nlp_score():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({'error': 'JSON body required'}), 400

    texts = data.get('texts')
    context = data.get('context')

    if not isinstance(texts, list) or len(texts) == 0:
        return jsonify({'error': 'texts must be a non-empty array'}), 400
    if context not in ('financial', 'social'):
        return jsonify({'error': 'context must be financial or social'}), 400

    scores = score(texts, context)
    return jsonify({'scores': scores})
