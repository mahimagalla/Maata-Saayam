export const scenarios = {
  scam: [
    { stage: 'incoming', speaker: 'Incoming call', line: 'తెలియని నంబరు' },
    { stage: 'listening', speaker: 'Elder', line: 'హలో, ఎవరు మాట్లాడుతున్నారు?' },
    { stage: 'caution', speaker: 'Caller', line: 'మీ bank account verify చేయాలి. మీ ఫోన్‌కి వచ్చిన OTP చెప్పండి.' },
    { stage: 'warning', speaker: 'Caller', line: 'ఈ call cut చేస్తే మిమ్మల్ని arrest చేస్తాం.' },
    { stage: 'rescue', speaker: 'Caller', line: 'నేను CBI officer ని. మీపై digital arrest ఉంది. వెంటనే డబ్బు safe account కి పంపండి. ఎవరికీ చెప్పకండి.' },
    { stage: 'recovery', speaker: 'Elder', line: 'నేను ఫోన్ పెట్టేస్తున్నాను. మా వాళ్లకి ఫోన్ చేస్తాను.' },
  ],
  genuine: [
    { stage: 'incoming', speaker: 'Incoming call', line: 'పరిచయమైన నంబరు' },
    { stage: 'listening', speaker: 'Caller', line: 'అమ్మా, నేను ఇంటికి వచ్చేటప్పుడు కూరగాయలు తీసుకురానా?' },
    { stage: 'listening', speaker: 'Elder', line: 'సరే, ఒక కిలో టమాటాలు తీసుకురా. ఇంటికి వచ్చాక కలిసి భోజనం చేద్దాం.' },
    { stage: 'finished', speaker: 'Elder', line: 'సరే, తర్వాత మాట్లాడదాం.' },
  ],
} as const

export type Scenario = keyof typeof scenarios
