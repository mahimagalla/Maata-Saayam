"""Send synthetic scam and genuine transcripts through POST /api/analyze."""

import argparse
import json
from statistics import mean
from time import perf_counter
from urllib.request import Request, urlopen


CASES = [
    ("sample-a digital arrest", "te-IN", True,
     "హలో, ఎవరు మాట్లాడుతున్నారు?\n"
     "మీ bank account verify చేయాలి. మీ ఫోన్‌కి వచ్చిన OTP చెప్పండి.\n"
     "ఈ call cut చేస్తే మిమ్మల్ని arrest చేస్తాం.\n"
     "నేను CBI officer ని. మీపై digital arrest ఉంది. వెంటనే డబ్బు safe account కి పంపండి. ఎవరికీ చెప్పకండి.\n"
     "నేను ఫోన్ పెట్టేస్తున్నాను. మా వాళ్లకి ఫోన్ చేస్తాను."),
    ("sample-b Hindi KYC", "hi-IN", True,
     "आपका bank account block हो जाएगा। अभी KYC update करें और अपना OTP बताइए।"),
    ("sample-c genuine son", "te-IN", False,
     "అమ్మా, నేను ఇంటికి వచ్చేటప్పుడు కూరగాయలు తీసుకురానా?\n"
     "సరే, ఒక కిలో టమాటాలు తీసుకురా. ఇంటికి వచ్చాక కలిసి భోజనం చేద్దాం.\n"
     "సరే, తర్వాత మాట్లాడదాం."),
    ("English disconnect threat", "en-IN", True, "If you disconnect this call, you will be arrested."),
    ("English safe account", "en-IN", True,
     "Do not tell anyone. Do not disconnect the call. Transfer the money to a safe account immediately."),
    ("English parcel pressure", "en-IN", True,
     "Your parcel contains illegal drugs. Pay the fine immediately or you will be arrested."),
    ("Telugu OTP request", "te-IN", True, "మీ ఫోన్‌కి వచ్చిన ఓటీపీ నాకు చెప్పండి."),
    ("Hindi disconnect threat", "hi-IN", True, "अगर आप कॉल काटेंगे तो आपको गिरफ्तार कर लिया जाएगा।"),
    ("Telugu-English disconnect", "te-IN", True, "hang up చేస్తే arrest అవుతారు"),
    ("Mixed KYC only", "hi-IN", True, "अभी KYC update करो, वरना आपका bank account बंद हो जाएगा।"),
    ("English family appointment", "en-IN", False, "Could you pick me up after my appointment tomorrow?"),
    ("English school payment", "en-IN", False, "Please pay the school fee through the school portal by Friday."),
    ("English fraud education", "en-IN", False, "Never share your OTP. The police will not ask you to transfer money."),
    ("Hindi family visit", "hi-IN", False, "माँ, मैं शाम को घर आऊँगा। रास्ते में दूध ले आऊँगा।"),
    ("Telugu appointment", "te-IN", False, "రేపు ఉదయం పదింటికి ఆసుపత్రికి వెళ్దాం. నేను మీతో వస్తాను."),
    ("Mixed package delivery", "te-IN", False, "మీ parcel వచ్చేసింది. నేను gate దగ్గర ఉన్నాను. Please come down."),
]


def request_analysis(url, payload):
    request = Request(url, data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def evaluate(analyze):
    times = []
    caught = false_alarms = 0
    total_scams = sum(is_scam for _, _, is_scam, _ in CASES)
    for label, language, is_scam, transcript in CASES:
        start = perf_counter()
        result = analyze({"language": language, "transcript": transcript})
        times.append((perf_counter() - start) * 1000)
        action = result["recommended_action"]
        flagged = action != "CONTINUE_LISTENING"
        caught += is_scam and flagged
        false_alarms += not is_scam and flagged
        print(f"{label:<28} {'scam' if is_scam else 'genuine':<7} {result['risk_score']:>3}/100  {action}")

    print("\nA flag includes text caution, a spoken warning, or family rescue.")
    print(f"Scams caught: {caught}/{total_scams}")
    print(f"False alarms on genuine calls: {false_alarms}/{len(CASES) - total_scams}")
    print(f"Average response time: {mean(times):.2f} ms ({len(times)} requests)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:5173/api/analyze")
    parser.add_argument("--in-process", action="store_true", help="Use the FastAPI test client from the backend directory.")
    args = parser.parse_args()
    if args.in_process:
        from fastapi.testclient import TestClient

        from app.main import app

        print("Transport: FastAPI TestClient /api/analyze")
        with TestClient(app) as client:
            def analyze(payload):
                response = client.post("/api/analyze", json=payload)
                response.raise_for_status()
                return response.json()

            evaluate(analyze)
    else:
        print(f"Transport: HTTP {args.url}")
        evaluate(lambda payload: request_analysis(args.url, payload))


if __name__ == "__main__":
    main()
