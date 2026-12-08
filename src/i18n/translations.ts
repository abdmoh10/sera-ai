import type { Language } from '../types/chat.ts';

export interface SuggestedPromptItem {
  id: string;
  label: string;
  category: string;
  prompt: string;
  suggestAttachment?: boolean;
}

export interface TranslationBundle {
  brandName: string;
  tagline: string;
  newChat: string;
  searchChatsPlaceholder: string;
  noConversationsYet: string;
  noSearchResults: string;
  today: string;
  yesterday: string;
  previous: string;
  rename: string;
  delete: string;
  confirmDelete: string;
  cancel: string;
  save: string;
  languageLabel: string;
  englishLabel: string;
  amharicLabel: string;
  welcomeGreetingLines: string[];
  suggestedPromptsHeading: string;
  suggestedPrompts: SuggestedPromptItem[];
  inputPlaceholder: string;
  attachFileLabel: string;
  sendLabel: string;
  stopLabel: string;
  copyLabel: string;
  copiedLabel: string;
  retryLabel: string;
  thinkingLabel: string;
  disclaimer: string;
  dropFilesHint: string;
  untitledChat: string;
  openSidebar: string;
  closeSidebar: string;
  closePreview: string;
  fileLimitError: string;
  fileTypeError: string;
  fileSizeError: string;
  attachmentsMaxHint: string;
  // Voice input & playback labels
  micStartLabel: string;
  micStopLabel: string;
  micCancelLabel: string;
  listeningLabel: string;
  transcribingLabel: string;
  micPermissionDenied: string;
  micNotFound: string;
  micNotSupported: string;
  transcriptionUncertainWarning: string;
  transcriptionNoSpeech: string;
  listenLabel: string;
  preparingVoiceLabel: string;
  pauseVoiceLabel: string;
  resumeVoiceLabel: string;
  stopVoiceLabel: string;
  autoVoiceLabel: string;
  voiceModeLabel: string;
  voiceModeExitLabel: string;
  voiceModeTitle: string;
  voiceModeSubtitle: string;
  voiceModeTapToSpeak: string;
  voiceModeContinueSpeaking: string;
  voiceModeAutoSendLabel: string;
  voiceModeReviewPrompt: string;
  voiceModeWaitingReply: string;
  voiceModeSpeakingReply: string;
  voiceModeSendTranscript: string;
}

export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  en: {
    brandName: 'SERA AI',
    tagline: 'From imagination to construction.',
    newChat: 'New Chat',
    searchChatsPlaceholder: 'Search conversations...',
    noConversationsYet: 'No saved conversations yet. Start a new design or calculation chat.',
    noSearchResults: 'No matching conversations found.',
    today: 'Today',
    yesterday: 'Yesterday',
    previous: 'Previous',
    rename: 'Rename',
    delete: 'Delete',
    confirmDelete: 'Confirm',
    cancel: 'Cancel',
    save: 'Save',
    languageLabel: 'Interface Language',
    englishLabel: 'English',
    amharicLabel: 'አማርኛ',
    welcomeGreetingLines: [
      "Hello! I'm SERA AI, your design and construction assistant.",
      'I can help you with architecture, carpentry, furniture design, construction calculations and much more.',
      'ሰላም! እንዴት ልርዳዎት?',
    ],
    suggestedPromptsHeading: 'Try asking SERA AI',
    suggestedPrompts: [
      {
        id: 'ethiopian-house',
        category: 'Architecture',
        label: 'Design a modern Ethiopian-style house.',
        prompt:
          'Design a modern Ethiopian-style family house concept. Please include space planning for a Salon, a modern kitchen plus traditional kitchen (ጓዳ), bedrooms, and local climate considerations.',
      },
      {
        id: 'wardrobe',
        category: 'Carpentry',
        label: 'Help me build a wardrobe.',
        prompt:
          'Help me design and build a sturdy 3-door bedroom wardrobe using materials commonly available in Ethiopia (like 18 mm MDF or Wanza). Include standard dimensions, hardware, and a cutting list.',
      },
      {
        id: 'concrete',
        category: 'Construction',
        label: 'Calculate concrete requirements.',
        prompt:
          'Help me calculate cement, sand (አሸዋ), and aggregate (ጠጠር) requirements for a reinforced concrete slab or footing. Ask me for my dimensions and mix grade first.',
      },
      {
        id: 'interior',
        category: 'Interior Design',
        label: 'Suggest an interior design.',
        prompt:
          'Suggest a warm, modern Ethiopian-inspired living room (Salon) interior design with furniture layout, color palette, lighting, and locally available wood/material finishes.',
      },
      {
        id: 'drawing',
        category: 'Drawings & Photos',
        label: 'Explain this architectural drawing.',
        prompt:
          'I would like you to explain an architectural drawing or construction photo. Tell me what details you look for, and I can upload my image or PDF.',
        suggestAttachment: true,
      },
    ],
    inputPlaceholder:
      'Ask about house layouts, furniture cutting lists, concrete math, or speak in Amharic / English...',
    attachFileLabel: 'Attach image or PDF',
    sendLabel: 'Send',
    stopLabel: 'Stop',
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    retryLabel: 'Retry',
    thinkingLabel: 'SERA is thinking...',
    disclaimer:
      'SERA AI provides design and estimation guidance. Verify structural, foundation, or electrical plans with a licensed engineer.',
    dropFilesHint: 'Drop images or PDF drawings here to attach',
    untitledChat: 'New Project Chat',
    openSidebar: 'Open sidebar',
    closeSidebar: 'Close sidebar',
    closePreview: 'Close preview',
    fileLimitError: 'You can attach up to 4 files per message.',
    fileTypeError: 'Unsupported file format. Please upload JPEG, PNG, WebP, GIF, or PDF files.',
    fileSizeError: 'Each file must be under 10 MB.',
    attachmentsMaxHint: 'Up to 4 images or PDFs (10 MB max each)',
    micStartLabel: 'Speak in Amharic or English',
    micStopLabel: 'Done speaking',
    micCancelLabel: 'Cancel recording',
    listeningLabel: 'Listening (Amharic / English)...',
    transcribingLabel: 'Transcribing speech...',
    micPermissionDenied:
      'Microphone access was denied. Please enable microphone permission in your browser settings, or type your message below.',
    micNotFound: 'No microphone was found on this device. You can type your message below.',
    micNotSupported:
      'Audio recording is not supported in this browser or requires a secure HTTPS connection.',
    transcriptionUncertainWarning:
      'Transcription confidence was low. Please review and edit the text below before sending, or record again.',
    transcriptionNoSpeech:
      'No clear speech was detected. Please speak closer to the microphone and try again.',
    listenLabel: 'Listen',
    preparingVoiceLabel: 'Preparing voice...',
    pauseVoiceLabel: 'Pause',
    resumeVoiceLabel: 'Resume',
    stopVoiceLabel: 'Stop',
    autoVoiceLabel: 'Auto-voice',
    voiceModeLabel: 'Voice Mode',
    voiceModeExitLabel: 'Exit Voice Mode',
    voiceModeTitle: 'Voice Conversation',
    voiceModeSubtitle: 'Speak naturally in Amharic, English, or mixed technical terms.',
    voiceModeTapToSpeak: 'Tap to speak',
    voiceModeContinueSpeaking: 'Continue speaking',
    voiceModeAutoSendLabel: 'Auto-send clear speech',
    voiceModeReviewPrompt: 'Review or edit recognized text before sending:',
    voiceModeWaitingReply: 'SERA is preparing your answer...',
    voiceModeSpeakingReply: 'SERA is speaking...',
    voiceModeSendTranscript: 'Send',
  },
  am: {
    brandName: 'SERA AI',
    tagline: 'ከሀሳብ እስከ ግንባታ።',
    newChat: 'አዲስ ውይይት',
    searchChatsPlaceholder: 'ውይይቶችን ይፈልጉ...',
    noConversationsYet: 'እስካሁን የተቀመጠ ውይይት የለም። አዲስ የዲዛይን ወይም የግንባታ ውይይት ይጀምሩ።',
    noSearchResults: 'ተዛማጅ ውይይት አልተገኘም።',
    today: 'ዛሬ',
    yesterday: 'ትናንት',
    previous: 'ቀደም ያሉ',
    rename: 'ስም ቀይር',
    delete: 'አጥፋ',
    confirmDelete: 'አረጋግጥ',
    cancel: 'ሰርዝ',
    save: 'አስቀምጥ',
    languageLabel: 'የገጽታ ቋንቋ',
    englishLabel: 'English',
    amharicLabel: 'አማርኛ',
    welcomeGreetingLines: [
      "Hello! I'm SERA AI, your design and construction assistant.",
      'I can help you with architecture, carpentry, furniture design, construction calculations and much more.',
      'ሰላም! እንዴት ልርዳዎት?',
    ],
    suggestedPromptsHeading: 'በነዚህ ርዕሶች መጀመር ይችላሉ',
    suggestedPrompts: [
      {
        id: 'ethiopian-house',
        category: 'አርክቴክቸር',
        label: 'ዘመናዊ የኢትዮጵያ ቤት ዲዛይን አድርግልኝ።',
        prompt:
          'ዘመናዊ የኢትዮጵያ ቤተሰብ መኖሪያ ቤት ዲዛይን ሃሳብ አዘጋጅልኝ። ሳሎን፣ ዘመናዊ ወጥ ቤት እና ባህላዊ ጓዳ፣ መኝታ ቤቶች እንዲሁም የአየር ንብረት ሁኔታን ያገናዘበ የቦታ አጠቃቀም አካትት።',
      },
      {
        id: 'wardrobe',
        category: 'አናጢነት',
        label: 'የልብስ ቁምሳጥን (Wardrobe) እንዴት እንደሚሰራ እርዳኝ።',
        prompt:
          'በኢትዮጵያ በቀላሉ በሚገኙ ቁሳቁሶች (ለምሳሌ 18 ሚ.ሜ MDF ወይም ዋንዛ) ባለ 3 በር የልብስ ቁምሳጥን (Wardrobe) እንዴት እንደሚሰራ ከልኬት እና ከመቁረጫ ዝርዝር (Cutting list) ጋር አሳየኝ።',
      },
      {
        id: 'concrete',
        category: 'ግንባታ',
        label: 'የኮንክሪት ግብዓቶችን ስሌት ስራልኝ።',
        prompt:
          'ለኮንክሪት ሥራ የሚያስፈልገውን የሲሚንቶ፣ የአሸዋ እና የጠጠር መጠን ለማስላት እርዳኝ። መጀመሪያ የቦታውን ልኬት እና የኮንክሪት ደረጃ (Mix ratio) ጠይቀኝ።',
      },
      {
        id: 'interior',
        category: 'የውስጥ ዲዛይን',
        label: 'የውስጥ ዲዛይን (Interior design) ሃሳብ ስጠኝ።',
        prompt:
          'ለዘመናዊ የኢትዮጵያ ቤት ሳሎን የውስጥ ዲዛይን (Interior design)፣ የቀለም ምርጫ፣ የመብራት እና የቤት ዕቃ አቀማመጥ ሃሳብ ስጠኝ።',
      },
      {
        id: 'drawing',
        category: 'ንድፍ እና ፎቶ',
        label: 'ይህንን የአርክቴክቸር ንድፍ አብራራልኝ።',
        prompt:
          'የአርክቴክቸር ንድፍ ወይም የግንባታ ፎቶ እንድታብራራልኝ እፈልጋለሁ። ምን አይነት መረጃዎችን እንደምታይ ንገረኝና ፎቶውን ወይም PDF ፋይሉን እልክልሃለሁ።',
        suggestAttachment: true,
      },
    ],
    inputPlaceholder: 'ስለ ቤት ፕላን፣ የቤት ዕቃ ልኬት፣ የኮንክሪት ስሌት ይጠይቁ ወይም በድምፅ ይናገሩ...',
    attachFileLabel: 'ፎቶ ወይም PDF ያያይዙ',
    sendLabel: 'ላክ',
    stopLabel: 'አቁም',
    copyLabel: 'ቅዳ',
    copiedLabel: 'ተቀድቷል',
    retryLabel: 'እንደገና ሞክር',
    thinkingLabel: 'ሴራ እያሰበ ነው...',
    disclaimer:
      'SERA AI የዲዛይን እና የግምት መረጃ ይሰጣል። ለመዋቅራዊ (Structural)፣ ለመሠረት እና ለኤሌክትሪክ ሥራዎች በባለሙያ መሐንዲስ ያረጋግጡ።',
    dropFilesHint: 'ለማያያዝ ፎቶዎችን ወይም PDF ንድፎችን እዚህ ይጣሉ',
    untitledChat: 'አዲስ የፕሮጀክት ውይይት',
    openSidebar: 'ዝርዝር ክፈት',
    closeSidebar: 'ዝርዝር ዝጋ',
    closePreview: 'ቅድመ ዕይታ ዝጋ',
    fileLimitError: 'በአንድ መልዕክት እስከ 4 ፋይሎች ብቻ ማያያዝ ይችላሉ።',
    fileTypeError: 'ይህ የፋይል አይነት አይደገፍም። እባክዎ JPEG, PNG, WebP, GIF ወይም PDF ይጠቀሙ።',
    fileSizeError: 'እያንዳንዱ ፋይል ከ10 MB በታች መሆን አለበት።',
    attachmentsMaxHint: 'እስከ 4 ፎቶዎች ወይም PDF (እያንዳንዱ ከ10 MB በታች)',
    micStartLabel: 'በአማርኛ ወይም በእንግሊዝኛ ይናገሩ',
    micStopLabel: 'ጨርሻለሁ',
    micCancelLabel: 'ቀረጻ ሰርዝ',
    listeningLabel: 'በማዳመጥ ላይ (አማርኛ / እንግሊዝኛ)...',
    transcribingLabel: 'ድምፅዎን ወደ ጽሁፍ በመቀየር ላይ...',
    micPermissionDenied:
      'የማይክሮፎን ፈቃድ አልተሰጠም። እባክዎ በአሳሽዎ ቅንብሮች ውስጥ ማይክሮፎን ይፍቀዱ ወይም መልዕክትዎን በጽሁፍ ይጻፉ።',
    micNotFound: 'በዚህ መሣሪያ ላይ ማይክሮፎን አልተገኘም። መልዕክትዎን በጽሁፍ መጻፍ ይችላሉ።',
    micNotSupported: 'ይህ አሳሽ የድምፅ ቀረጻን አይደግፍም ወይም ደህንነቱ የተጠበቀ HTTPS ግንኙነት ያስፈልገዋል።',
    transcriptionUncertainWarning:
      'የድምፅ ግልጽነት ዝቅተኛ ስለነበር ከመላክዎ በፊት ጽሁፉን ያረጋግጡ ወይም እንደገና ይቅረጹ።',
    transcriptionNoSpeech: 'ግልጽ ንግግር አልተሰማም። እባክዎ ወደ ማይክሮፎኑ ቀረብ ብለው እንደገና ይሞክሩ።',
    listenLabel: 'አዳምጥ',
    preparingVoiceLabel: 'ድምፅ በመዘጋጀት ላይ...',
    pauseVoiceLabel: 'አቁም',
    resumeVoiceLabel: 'ቀጥል',
    stopVoiceLabel: 'ዝጋ',
    autoVoiceLabel: 'ራስ-ሰር ድምፅ',
    voiceModeLabel: 'የድምፅ ውይይት',
    voiceModeExitLabel: 'ከድምፅ ውይይት ውጣ',
    voiceModeTitle: 'የድምፅ ውይይት ሁነታ',
    voiceModeSubtitle: 'በአማርኛ፣ በእንግሊዝኛ ወይም በቅይጥ የግንባታ ቃላት በነጻነት ይናገሩ።',
    voiceModeTapToSpeak: 'ለመናገር ይንኩ',
    voiceModeContinueSpeaking: 'ንግግር ቀጥል',
    voiceModeAutoSendLabel: 'ግልጽ ንግግርን በራስ-ሰር ላክ',
    voiceModeReviewPrompt: 'ከመላክዎ በፊት የተጻፈውን ያረጋግጡ ወይም ያርሙ፦',
    voiceModeWaitingReply: 'ሴራ መልስ በማዘጋጀት ላይ ነው...',
    voiceModeSpeakingReply: 'ሴራ በድምፅ እያብራራ ነው...',
    voiceModeSendTranscript: 'ላክ',
  },
};
