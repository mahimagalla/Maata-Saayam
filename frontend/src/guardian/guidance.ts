import { fallbackMessage } from '../family/rescueAudio'
import { warningText } from './warningAudio'

export const guidance = {
  'te-IN': {
    caution: 'తొందరపడకండి. వివరాలు చెప్పే ముందు, మీకు తెలిసిన అధికారిక నంబరుకు మీరే ఫోన్ చేసి తెలుసుకోండి.',
    otp: 'మీ ఓటీపీ లేదా పిన్‌ను ఎవరికీ చెప్పకండి. అవసరమైతే బ్యాంకు అధికారిక నంబరుకు మీరే ఫోన్ చేయండి.',
    warning: warningText, fallback: fallbackMessage,
    hangUp: 'ఫోన్ పెట్టేయండి. నమ్మకమైన కుటుంబ సభ్యుడికి మీరే ఫోన్ చేయండి.',
    levels: { CAUTION: 'జాగ్రత్త', WARNING: 'హెచ్చరిక', CRITICAL: 'తీవ్ర హెచ్చరిక' },
    replay: 'హెచ్చరిక మళ్లీ వినండి', playing: 'హెచ్చరిక వినిపిస్తోంది…',
    audioError: 'ఆడియో వినిపించలేదు. పైన ఉన్న సూచన చదవండి లేదా మళ్లీ వినండి.',
    rescue: ['కుటుంబ సహాయం', 'సేవ్ చేసిన సందేశం కోసం చూస్తున్నాం…', 'నమ్మకమైన వ్యక్తి సందేశం', 'మాట సాయం భద్రతా సూచన',
      'సందేశం వినిపిస్తోంది.', 'ఆడియో వినిపించలేదు. కింద ఉన్న సూచన చదవండి.', 'సందేశం మళ్లీ వినండి', 'కుటుంబ సహాయం మూసివేయండి'],
  },
  'en-IN': {
    caution: 'Take your time. Before sharing details, hang up and call back on an official number you already know.',
    otp: 'Keep your OTP and PIN to yourself. If you are worried, call your bank on its official number.',
    warning: 'Hang up now. Do not share your OTP or send money. Call someone you trust.',
    fallback: 'You have time. Hang up. Do not send money. Call a family member you trust on their usual number.',
    hangUp: 'Hang up. Call a family member you trust.',
    levels: { CAUTION: 'Be careful', WARNING: 'Warning', CRITICAL: 'Urgent warning' },
    replay: 'Hear the warning again', playing: 'Playing the warning…',
    audioError: 'Speech audio is unavailable. Read the guidance above or try again.',
    rescue: ['Family help', 'Looking for your saved message…', 'Message from someone you trust', 'Maata-Saayam safety message',
      'Playing the message.', 'Speech audio is unavailable. Read the message below.', 'Hear the message again', 'Close family help'],
  },
  'hi-IN': {
    caution: 'जल्दबाज़ी न करें। अपनी जानकारी देने से पहले फ़ोन काटें और उस संस्था के आधिकारिक नंबर पर खुद फ़ोन करें।',
    otp: 'अपना ओटीपी या पिन किसी को न बताएं। ज़रूरत हो तो अपने बैंक के आधिकारिक नंबर पर खुद फ़ोन करें।',
    warning: 'अभी फ़ोन काट दें। किसी को ओटीपी न बताएं और पैसे न भेजें। किसी भरोसेमंद व्यक्ति को फ़ोन करें।',
    fallback: 'घबराएं नहीं। फ़ोन काट दें और पैसे न भेजें। परिवार के किसी भरोसेमंद सदस्य को उनके जाने-पहचाने नंबर पर फ़ोन करें।',
    hangUp: 'फ़ोन काट दें। परिवार के किसी भरोसेमंद सदस्य को खुद फ़ोन करें।',
    levels: { CAUTION: 'सावधान रहें', WARNING: 'चेतावनी', CRITICAL: 'तुरंत ध्यान दें' },
    replay: 'चेतावनी फिर सुनें', playing: 'चेतावनी सुनाई जा रही है…',
    audioError: 'आवाज़ उपलब्ध नहीं है। ऊपर दिए निर्देश पढ़ें या फिर कोशिश करें।',
    rescue: ['परिवार की मदद', 'सेव किया संदेश ढूँढ रहे हैं…', 'भरोसेमंद व्यक्ति का संदेश', 'माटा सायम का सुरक्षा संदेश',
      'संदेश सुनाया जा रहा है।', 'आवाज़ उपलब्ध नहीं है। नीचे संदेश पढ़ें।', 'संदेश फिर सुनें', 'परिवार की मदद बंद करें'],
  },
} as const
