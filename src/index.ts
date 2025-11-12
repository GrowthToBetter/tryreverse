// --- Skrip Wayground API Fetching (Disesuaikan dari gbaranski/quizizz-cheat) ---

// --- Definisi Tipe Dasar ---
// Kita definisikan tipe sederhana untuk objek Vue, Game State, dan Question
// Ini membantu TypeScript memahami struktur data kita

interface VueElement extends HTMLElement {
  __vue__?: any; // Tipe __vue__ bisa bervariasi, gunakan 'any' untuk fleksibilitas
}

interface GameState {
  data: {
    roomHash?: string;
    quizId?: string;
    roomCode?: string;
    // tambahkan field lain jika diperlukan
  };
  player: {
    playerId?: string;
    id?: string;
    // tambahkan field lain jika diperlukan
  };
  questions: {
    currentId?: string;
    // tambahkan field lain jika diperlukan
  };
  // tambahkan field game state lainnya jika diperlukan
  // misalnya: roomHash?: string; quizId?: string; dll.
}

interface QuizQuestion {
  _id: string;
  structure: {
    answer?: number | number[]; // Jawaban bisa berupa nomor atau array nomor
    options?: Array<{
      text: string;
      isCorrect?: boolean;
      // tambahkan field lain dari opsi jika diperlukan
    }>;
    // tambahkan field structure lainnya jika diperlukan
  };
  // tambahkan field pertanyaan lainnya jika diperlukan
}

interface QuizData {
  data: {
    questions: QuizQuestion[];
  };
}

// Base URL API untuk wayground.com
const WAYGROUND_API_BASE = 'https://wayground.com'; // Hapus spasi ekstra

// --- Fungsi untuk mengambil data game dari Vue (Disesuaikan untuk Wayground) ---
// Kita coba beberapa struktur umum yang ditemukan sebelumnya
// Dan tambahkan pencarian elemen root yang lebih fleksibel
async function getGameState(): Promise<GameState> {
  // Tunggu hingga DOM siap dan coba beberapa selector umum untuk elemen root Vue
  await new Promise<void>((resolve) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => resolve());
    } else {
      // Jika DOM sudah siap, lanjutkan segera
      resolve();
    }
  });

  // Coba beberapa kemungkinan selector untuk elemen root Vue
  const possibleSelectors = [
    'body > div', // Selector asli
    'body > div.app', // Jika ada kelas 'app'
    'body > div#app', // Jika ada id 'app'
    'body > div.root-component', // Berdasarkan selector sebelumnya di thread ini
    'div.root-component', // Alternatif tanpa body >
    '.root-component', // Alternatif lain
    // Tambahkan selector lain yang mungkin Anda lihat di DOM
  ];

  let vueInstance: any = null;
  let foundElement: Element | null = null;

  for (const selector of possibleSelectors) {
    foundElement = document.querySelector(selector);
    if (foundElement && (foundElement as VueElement).__vue__) {
      vueInstance = (foundElement as VueElement).__vue__;
      console.debug(`Found Vue instance on element selected by: ${selector}`); // Debug log
      break; // Hentikan loop jika ditemukan
    }
  }

  // Jika tidak ditemukan melalui selector, coba cari secara manual di body (opsional, bisa lambat)
  if (!vueInstance) {
    console.debug("Vue instance not found using selectors, trying manual search in body..."); // Debug log
    const allElements = document.body.querySelectorAll('*');
    // Perbaikan: Konversi NodeListOf ke array untuk iterasi yang aman
    for (const elem of Array.from(allElements)) {
      if ((elem as VueElement).__vue__) {
        vueInstance = (elem as VueElement).__vue__;
        foundElement = elem;
        console.debug(`Found Vue instance manually on element:`, elem); // Debug log
        break;
      }
    }
  }

  if (!vueInstance) {
    console.debug("DOM elements inspected:", document.querySelectorAll('*').length); // Debug log - jumlah elemen
    throw new Error('Vue root instance tidak ditemukan di Wayground. DOM mungkin belum siap atau struktur berbeda.');
  }

  // Coba beberapa struktur state game yang mungkin ada di Wayground
  let gameState: GameState | undefined = vueInstance.$store?._vm?._data?.$$state?.game;
  if (!gameState) {
      gameState = vueInstance.$store?._vm?._data?._state?.v?.game;
  }
  if (!gameState) {
      gameState = vueInstance.$store?._vm?._data?.state?.game;
  }
  // Tambahkan lebih banyak cek jika perlu berdasarkan inspeksi manual di DevTools

  if (!gameState) {
    console.debug("Game state structure not found in Vue instance. Available properties:", Object.keys(vueInstance.$store?._vm?._data || {})); // Debug log
    throw new Error('Game state tidak ditemukan dalam Vue store di Wayground.');
  }

  return gameState;
}

// Fungsi untuk mendapatkan informasi pertanyaan saat ini (Disesuaikan)
const getQuestionInfo = async (): Promise<{
  questionID: string;
  roomHash: string;
  playerId: string;
  quizID: string;
  roomCode: string;
}> => {
  const gameState = await getGameState(); // Gunakan fungsi baru

  return {
    // Cocokkan nama field dengan struktur gameState di Wayground
    roomHash:   gameState.data.roomHash || gameState['roomHash'] || '',
    playerId:   gameState.player.playerId || gameState.player['id'] || '',
    quizID:     gameState.data.quizId || gameState['quizId'] || '',
    roomCode:   gameState.data.roomCode || gameState['roomCode'] || '',
    questionID: gameState.questions.currentId || gameState['currentQuestionId'] || '',
  };
};

// Fungsi untuk mendapatkan roomHash (Disesuaikan)
const getRoomHash = async (): Promise<string> => {
  const gameState = await getGameState(); // Gunakan fungsi baru
  return gameState.data.roomHash || gameState['roomHash'] || '';
};

// --- Fungsi untuk mengambil data kuis dari API Wayground ---
// Kita gunakan endpoint /quiz-info yang ditemukan dari jaringan
async function fetchQuizDataFromWayground(): Promise<QuizData> {
  try {
    const roomHash = await getRoomHash();
    if (!roomHash) {
        throw new Error('RoomHash tidak ditemukan untuk mengambil data kuis dari Wayground.');
    }

    // Bangun URL API berdasarkan endpoint /quiz-info
    const quizInfoUrl = `${WAYGROUND_API_BASE}/_gameapi/main/public/v1/games/${roomHash}/quiz-info?gameState=running&gameType=async&fetchQuizName=false`; // Ganti gameType jika perlu (solo, live, dll)
    console.log('Mengambil data kuis dari (Wayground API):', quizInfoUrl);

    const response = await fetch(quizInfoUrl, {
        method: 'GET',
        headers: {
            'Accept': 'application/json',
            // Sertakan cookie jika diperlukan untuk otorisasi
            // 'X-CSRF-Token': getCSRFToken(), // Jika diperlukan
            // 'X-Quizizz-Uid': getQuizizzUid(), // Jika diperlukan
        },
        credentials: 'include' // Sertakan cookie
    });

    if (!response.ok) {
        console.error(`Request Wayground quiz-info gagal: ${response.status} ${response.statusText}`);
        const errorText = await response.text();
        console.error('Detail error:', errorText);
        throw new Error(`Gagal mengambil data dari Wayground API: ${response.status}`);
    }

    const quizData: QuizData = await response.json();
    console.log('Data kuis diterima dari Wayground API (quiz-info):', quizData);
    // quizData kemungkinan besar langsung berisi { data: { questions: [...] } }
    return quizData;

  } catch (error) {
    console.error('Kesalahan saat mengambil data kuis dari Wayground API:', error);
    throw error;
  }
}


// --- Fungsi untuk mendapatkan elemen opsi (Disesuaikan jika perlu) ---
const getQuestionsElement = (): HTMLElement => {
  // Coba beberapa selector umum untuk kontainer opsi
  const selectors = [
    "div.options-container",
    ".options-container",
    "[class*='options' i][class*='container' i]",
    ".screen-game .options-container", // Lebih spesifik
    // Tambahkan selector lain jika struktur berbeda
  ];

  for (const selector of selectors) {
    const elem = document.querySelector<HTMLElement>(selector);
    if (elem && elem.children.length > 0) {
      const firstChild = elem.children[0] as VueElement;
      // Pastikan elemen anak memiliki data Vue untuk opsi
      if (firstChild && firstChild.__vue__ && firstChild.__vue__.optionData) {
         // console.debug("Found options container:", elem); // Opsional
         return elem;
      }
    }
  }
  throw new Error("Unable to retrieve questions list element on Wayground. Selectors might be outdated.");
};

// --- Fungsi untuk mengubah opasitas elemen (Menyoroti jawaban salah) ---
const changeElementOpacity = (elem: HTMLElement): void => { // Tambahkan type hint
  elem.style.opacity = "0.2"; // Ganti dari "20%" ke 0.2
};

// --- Fungsi untuk menyoroti jawaban benar (Disesuaikan untuk struktur Wayground/Quizizz) ---
const highlightAnswers = (question: QuizQuestion): void => { // Tambahkan type hint
  let questionsElem: HTMLElement;
  try {
     questionsElem = getQuestionsElement();
  } catch (e) {
     console.error("Failed to get questions element:", (e as Error).message); // Type assertion untuk error
     return;
  }

  // Perubahan di sini: Gunakan Array.from dan konversi tipe
  const arr: HTMLElement[] = Array.from(questionsElem.children, child => child as HTMLElement);

  // --- Perubahan Utama: Deklarasikan dan isi correctIndices di sini ---
  let correctIndices: number[] = []; // Tipe eksplisit untuk array nomor

  // Cocokkan struktur jawaban dari Wayground API
  // Dari permintaan jaringan dan skrip asli, struktur bisa seperti:
  // question.structure.answer
  // atau question.structure.options[] dengan isCorrect
  let answerData = question.structure?.answer;

  if (answerData !== undefined) {
      // Jika answerData adalah array (banyak jawaban)
      if (Array.isArray(answerData)) {
          correctIndices = answerData as number[]; // Type assertion jika diperlukan
      } else {
          // Jika answerData adalah nomor (satu jawaban)
          correctIndices = [answerData as number]; // Type assertion
      }
  } else if (question.structure?.options) {
      // Jika tidak ada 'answer', coba cari dari isCorrect di options
      question.structure.options.forEach((opt, idx) => {
          if (opt.isCorrect) {
              correctIndices.push(idx);
          }
      });
  }

  // Jika tidak ada jawaban yang ditemukan
  if (correctIndices.length === 0) {
    // Jika ada opsi teks, mungkin tampilkan semua sebagai kemungkinan
    if (question.structure?.options) {
        const answers = question.structure.options.map((option) => option.text).join(" or ");
        console.info("Possible answers (no specific correct ID found):", answers);
    } else {
        console.warn("No answer data found for question:", question._id);
    }
    return; // Keluar jika tidak ada jawaban untuk disorot
  }

  // Filter dan soroti jawaban salah
  arr.forEach((e: HTMLElement, index: number) => { // Gunakan index dari forEach
    let isCorrect = correctIndices.includes(index); // Gunakan correctIndices yang sudah didefinisikan

    if (!isCorrect) {
      changeElementOpacity(e);
    } else {
      // Opsional: Tambahkan indikator untuk jawaban benar
      e.style.border = "2px solid green";
      console.log("Jawaban benar disorot (index):", index, e);
    }
  });
}

const msg = `%c
    Modified Script for Wayground (Fetching API Method)!
    Based on gbaranski/quizizz-cheat
      `;

// --- Fungsi utama ---
(async () => {
  console.log(msg, "color: blue; font-weight: bold;");

  let quizData: QuizData;
  try {
    // Ambil data kuis dari API Wayground
    quizData = await fetchQuizDataFromWayground();
    if (!quizData || !quizData.data || !Array.isArray(quizData.data.questions)) {
        throw new Error("Struktur data kuis dari Wayground API tidak valid.");
    }
    console.log("Quiz data fetched successfully from Wayground API.");
  } catch (fetchError) {
    console.error("Error fetching quiz data from Wayground API:", fetchError);
    return; // Hentikan eksekusi jika gagal mengambil data
  }

  let lastQuestionID: string | undefined = undefined;

  const checkForNewQuestion = async () => {
    try {
      const questionInfo = await getQuestionInfo(); // Gunakan versi async
      if (questionInfo.questionID !== lastQuestionID) {
        console.log("New question detected (Wayground API):", questionInfo.questionID);
        // Cari pertanyaan dalam data yang diambil
        const foundQuestion = quizData.data.questions.find((q) => q._id === questionInfo.questionID);
        if (foundQuestion) {
          console.log("Found question details (Wayground API):", foundQuestion);
          highlightAnswers(foundQuestion);
          lastQuestionID = questionInfo.questionID;
        } else {
          console.warn("Question ID not found in fetched quiz data from Wayground API:", questionInfo.questionID);
        }
      }
    } catch (infoError) {
      // Ini bisa terjadi saat game sedang loading
      // console.debug("Could not get question info (Wayground API):", (infoError as Error).message);
    }
  };

  // Jalankan sekali saat skrip dimulai
  await checkForNewQuestion();
  // Cek secara berkala
  setInterval(checkForNewQuestion, 500);

  console.log("Question monitoring started for Wayground (API Method).");
})();