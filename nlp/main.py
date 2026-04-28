import os
from flask import Flask
from app.routes.health import health_bp
from app.routes.score import score_bp

app = Flask(__name__)
app.register_blueprint(health_bp)
app.register_blueprint(score_bp)

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    print(f'[SteamPulse NLP] Starting on port {port}', flush=True)
    app.run(host='0.0.0.0', port=port, debug=False)
