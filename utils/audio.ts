/**
 * Audio utilities for sound effects and voice
 */

/**
 * Get Fiona (Scottish English) voice
 */
function getBritishVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  
  // First priority: Fiona (Scottish English voice)
  const fionaVoice = voices.find(voice => voice.name.includes('Fiona'));
  if (fionaVoice) {
    return fionaVoice;
  }
  
  // Fallback: any British English voice
  const britishVoice = voices.find(voice => voice.lang === 'en-GB');
  if (britishVoice) {
    return britishVoice;
  }
  
  // Fallback: any English voice
  return voices.find(voice => voice.lang.startsWith('en')) || null;
}

/**
 * Play a ding/notification sound using Web Audio API
 */
export function playDing(): void {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Create oscillator for the ding sound
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    // Connect nodes
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    // Configure the sound - a pleasant notification ding
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(800, audioContext.currentTime); // Higher frequency for ding
    
    // Envelope for natural sound
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    // Play the sound
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
    
    // Clean up
    setTimeout(() => {
      audioContext.close();
    }, 1000);
  } catch (error) {
    console.warn('Could not play ding sound:', error);
  }
}

/**
 * Speak a welcome message using Web Speech API
 */
export function speakWelcome(userName?: string): void {
  try {
    // Check if browser supports speech synthesis
    if (!('speechSynthesis' in window)) {
      console.warn('Speech synthesis not supported');
      return;
    }
    
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    
    // Create utterance
    const message = userName ? `Welcome back, ${userName}` : 'Welcome back';
    const utterance = new SpeechSynthesisUtterance(message);
    
    // Configure voice settings
    utterance.rate = 1.0; // Normal speed
    utterance.pitch = 1.0; // Normal pitch
    utterance.volume = 0.8; // Slightly reduced volume
    
    // Use British English voice
    const britishVoice = getBritishVoice();
    if (britishVoice) {
      utterance.voice = britishVoice;
    }
    
    // Speak
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.warn('Could not speak welcome message:', error);
  }
}

/**
 * Play welcome sounds (ding + voice)
 */
export function playWelcomeSounds(userName?: string): void {
  // Play ding first
  playDing();
  
  // Then speak after a short delay
  setTimeout(() => {
    speakWelcome(userName);
  }, 200);
}

/**
 * Speak a message using Web Speech API
 */
export function speak(message: string): void {
  try {
    // Check if browser supports speech synthesis
    if (!('speechSynthesis' in window)) {
      console.warn('Speech synthesis not supported');
      return;
    }
    
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    
    // Create utterance
    const utterance = new SpeechSynthesisUtterance(message);
    
    // Configure voice settings
    utterance.rate = 1.0; // Normal speed
    utterance.pitch = 1.0; // Normal pitch
    utterance.volume = 0.8; // Slightly reduced volume
    
    // Use British English voice
    const britishVoice = getBritishVoice();
    if (britishVoice) {
      utterance.voice = britishVoice;
    }
    
    // Speak
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    console.warn('Could not speak message:', error);
  }
}

/**
 * Speak PO email success message
 */
export function speakPOEmailSuccess(vendorName: string): void {
  const message = `This PO has been successfully sent to ${vendorName}`;
  speak(message);
}

/**
 * Speak PO email failure message
 */
export function speakPOEmailFailure(vendorName: string): void {
  const message = `Failed to send to ${vendorName}`;
  speak(message);
}

/**
 * Initialize voices (call this on app load to ensure voices are available)
 */
export function initializeVoices(): void {
  if ('speechSynthesis' in window) {
    // Load voices
    window.speechSynthesis.getVoices();
    
    // Some browsers need this event to load voices
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }
}
