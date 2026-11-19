// App feature flags an admin can toggle (keys match AppConfig.features on the backend).
export const FEATURES = [
  { key: 'voiceCalls', label: 'Voice calls', desc: 'Let users make audio calls.' },
  { key: 'videoCalls', label: 'Video calls', desc: 'Let users make video calls.' },
  { key: 'imageSharing', label: 'Image sharing', desc: 'Allow images in messages.' },
  { key: 'voiceNotes', label: 'Voice notes', desc: 'Allow recording and sending audio clips.' },
  { key: 'otpVerification', label: 'Email OTP verification', desc: 'Require a 6-digit email code to register.' },
];
