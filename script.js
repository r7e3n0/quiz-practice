
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ===================================
// Supabase接続設定
// ===================================

const SUPABASE_URL =
    'https://gqtzfifkzlofokxmvgaf.supabase.co';

const SUPABASE_KEY =
    'sb_publishable_7Em5YMOEiYDOZ2rHi0I8KA_EqBEV2Kw';

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// ===================================
// 設定
// ===================================

// 文字送り速度（ミリ秒）
const TYPING_SPEED = 100;

// ===================================
// HTML要素の取得
// ===================================

const loginArea = document.getElementById('login-area');
const homeArea = document.getElementById('home-area');
const quizArea = document.getElementById('quiz-area');
const manageArea = document.getElementById('manage-area');
const editArea = document.getElementById('edit-area');

const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const loginButton = document.getElementById('login-button');
const message = document.getElementById('message');

const allQuestionsButton =
    document.getElementById('all-questions-button');

const incorrectQuestionsButton =
    document.getElementById('incorrect-questions-button');

const questionElement =
    document.getElementById('question-text');

const answerElement =
    document.getElementById('answer-text');

const stopButton =
    document.getElementById('stop-button');

const answerButton =
    document.getElementById('answer-button');

const resultButtons =
    document.getElementById('result-buttons');

const homeButton =
    document.getElementById('home-button');

const manageQuestionsButton =
    document.getElementById('manage-questions-button');

const manageHomeButton =
    document.getElementById('manage-home-button');

const addQuestionButton =
    document.getElementById('add-question-button');

const saveQuestionButton =
    document.getElementById('save-question-button');

const cancelEditButton =
    document.getElementById('cancel-edit-button');

const questionInput =
    document.getElementById('question-input');

const answerInput =
    document.getElementById('answer-input');

const editTitle =
    document.getElementById('edit-title');

const questionList =
    document.getElementById('question-list');

const searchInput =
    document.getElementById('search-input');

// ===================================
// 変数
// ===================================

let currentQuestion = null;
let currentMode = 'all';

let editingQuestionId = null;

let typingTimer = null;
let currentCharIndex = 0;

let allManageQuestions = [];

// ===================================
// 画面切り替え
// ===================================

function showLogin() {
    loginArea.hidden = false;
    homeArea.hidden = true;
    quizArea.hidden = true;
    manageArea.hidden = true;
    editArea.hidden = true;
}

function showHome() {
    loginArea.hidden = true;
    homeArea.hidden = false;
    quizArea.hidden = true;
    manageArea.hidden = true;
    editArea.hidden = true;
}

function showQuiz() {
    loginArea.hidden = true;
    homeArea.hidden = true;
    quizArea.hidden = false;
    manageArea.hidden = true;
    editArea.hidden = true;
}

function showManage() {
    loginArea.hidden = true;
    homeArea.hidden = true;
    quizArea.hidden = true;
    manageArea.hidden = false;
    editArea.hidden = true;
}

function showEdit() {
    loginArea.hidden = true;
    homeArea.hidden = true;
    quizArea.hidden = true;
    manageArea.hidden = true;
    editArea.hidden = false;
}

// ===================================
// ログイン処理
// ===================================

loginButton.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const { error } =
        await supabase.auth.signInWithPassword({
            email,
            password
        });

    if (error) {
        message.textContent =
            'ログインに失敗しました：' + error.message;
        return;
    }

    message.textContent = '';
    showHome();
});

// ===================================
// ログイン状態の確認
// ===================================

async function checkLogin() {
    const { data, error } =
        await supabase.auth.getSession();

    if (error) {
        console.error('ログイン状態の確認に失敗:', error);
        showLogin();
        return;
    }

    if (data.session) {
        showHome();
    } else {
        showLogin();
    }
}

supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') {
        showLogin();
    }
});

checkLogin();

// ===================================
// 出題モード選択
// ===================================

allQuestionsButton.addEventListener('click', () => {
    startQuiz('all');
});

incorrectQuestionsButton.addEventListener('click', () => {
    startQuiz('incorrect');
});

// ===================================
// クイズ開始・問題取得
// ===================================

async function startQuiz(mode) {
    currentMode = mode;

    const { data: questions, error: questionError } =
        await supabase
            .from('questions')
            .select('id, question_text, answer_text')
            .eq('is_active', true);

    if (questionError) {
        alert(
            '問題の取得に失敗しました：' +
            questionError.message
        );
        return;
    }

    const { data: histories, error: historyError } =
        await supabase
            .from('answer_history')
            .select('question_id, is_correct, created_at')
            .order('created_at', { ascending: false });

    if (historyError) {
        alert(
            '回答履歴の取得に失敗しました：' +
            historyError.message
        );
        return;
    }

    // 正解数・不正解数・直近の回答結果を集計
    const counts = {};

    histories.forEach(history => {
        if (!counts[history.question_id]) {
            counts[history.question_id] = {
                correct: 0,
                incorrect: 0,
                latestCorrect: history.is_correct
            };
        }

        if (history.is_correct) {
            counts[history.question_id].correct++;
        } else {
            counts[history.question_id].incorrect++;
        }
    });

    // 出題対象を決定
    let targetQuestions = questions;

    if (mode === 'incorrect') {
        targetQuestions = questions.filter(question =>
            counts[question.id]?.latestCorrect === false
        );
    }

    if (targetQuestions.length === 0) {
        alert('出題できる問題がありません。');
        return;
    }

    // 出題重みを計算
    const weightedQuestions = targetQuestions.map(question => {
        const history = counts[question.id];

        let weight;

        if (!history) {
            // 未出題：最も出やすい
            weight = 3;
        } else if (history.latestCorrect === false) {
            // 直近不正解：過去の不正解が多いほど出やすい
            weight = 2 + history.incorrect / (history.incorrect + 1);
        } else {
            // 直近正解：過去の正解が多いほど出にくい
            weight = 1 / (history.correct + 1);
        }

        return {
            question,
            weight
        };
    });

    // 重みに応じてランダム選択
    const totalWeight = weightedQuestions.reduce(
        (sum, item) => sum + item.weight,
        0
    );

    let random = Math.random() * totalWeight;

    let selectedQuestion =
        weightedQuestions[0].question;

    for (const item of weightedQuestions) {
        random -= item.weight;

        if (random < 0) {
            selectedQuestion = item.question;
            break;
        }
    }

    currentQuestion = selectedQuestion;

    // クイズ画面を表示
    showQuiz();

    questionElement.textContent = '';
    answerElement.textContent =
        currentQuestion.answer_text;

    answerElement.hidden = true;

    stopButton.hidden = false;
    answerButton.hidden = false;
    resultButtons.hidden = true;

    currentCharIndex = 0;
    stopButton.textContent = 'STOP';

    startTyping();
}

// ===================================
// 問題文の文字送り
// ===================================

function startTyping() {
    clearInterval(typingTimer);

    const question = currentQuestion.question_text;

    typingTimer = setInterval(() => {
        questionElement.textContent +=
            question[currentCharIndex];

        currentCharIndex++;

        if (currentCharIndex >= question.length) {
            stopTyping();
            stopButton.hidden = true;
        }
    }, TYPING_SPEED);
}

function stopTyping() {
    clearInterval(typingTimer);
    typingTimer = null;
}

// ===================================
// STOPボタン
// ===================================

stopButton.addEventListener('click', () => {
    if (typingTimer) {
        // 文字送り中なら停止
        stopTyping();
        stopButton.textContent = '再開';
    } else {
        // 停止中なら再開
        stopButton.textContent = 'STOP';
        startTyping();
    }
});

// ===================================
// 答えを見る
// ===================================

answerButton.addEventListener('click', () => {
    stopTyping();

    questionElement.textContent =
        currentQuestion.question_text;

    answerElement.hidden = false;

    stopButton.hidden = true;
    answerButton.hidden = true;
    resultButtons.hidden = false;
});

// ===================================
// 回答結果の保存
// ===================================

async function saveAnswer(isCorrect) {
    if (!currentQuestion) {
        return;
    }

    const questionId = currentQuestion.id;

    // 回答履歴を保存
    const { error } = await supabase
        .from('answer_history')
        .insert({
            question_id: questionId,
            is_correct: isCorrect
        });

    if (error) {
        alert(
            '回答履歴の保存に失敗しました：' +
            error.message
        );
        return;
    }

    // 直近3回の回答履歴を取得
    const { data: histories, error: historyError } =
        await supabase
            .from('answer_history')
            .select('is_correct')
            .eq('question_id', questionId)
            .order('created_at', { ascending: false })
            .limit(3);

    if (historyError) {
        alert(
            '回答履歴の確認に失敗しました：' +
            historyError.message
        );
        return;
    }

    // 直近3回すべて正解なら削除
    if (
        histories.length === 3 &&
        histories.every(history => history.is_correct)
    ) {
        // 回答履歴を削除
        const { error: deleteHistoryError } = await supabase
            .from('answer_history')
            .delete()
            .eq('question_id', questionId);

        if (deleteHistoryError) {
            alert(
                '回答履歴の削除に失敗しました：' +
                deleteHistoryError.message
            );
            return;
        }

        // 問題を物理削除
        const { error: deleteQuestionError } = await supabase
            .from('questions')
            .delete()
            .eq('id', questionId);

        if (deleteQuestionError) {
            alert(
                '問題の削除に失敗しました：' +
                deleteQuestionError.message
            );
            return;
        }

        alert('3回連続正解！問題を削除しました！');
    }

    startQuiz(currentMode);
}

document.getElementById('correct-button')
    .addEventListener('click', () => {
        saveAnswer(true);
    });

document.getElementById('incorrect-button')
    .addEventListener('click', () => {
        saveAnswer(false);
    });

// ===================================
// ホームへ戻る
// ===================================

homeButton.addEventListener('click', () => {
    stopTyping();
    showHome();
});

manageHomeButton.addEventListener('click', () => {
    showHome();
});

// ===================================
// 問題管理画面
// ===================================

manageQuestionsButton.addEventListener('click', async () => {
    showManage();
    await loadQuestions();
});

// 検索欄の入力イベント
searchInput.addEventListener('input', () => {
    loadQuestions();
});

// ===================================
// 問題一覧の取得・表示
// ===================================

async function loadQuestions() {
    questionList.innerHTML = '';

    // まだ問題を取得していない場合だけDBから取得
    if (allManageQuestions.length === 0) {
        const { data: questions, error } = await supabase
            .from('questions')
            .select('id, question_text, answer_text')
            .eq('is_active', true)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('問題の取得に失敗:', error);
            alert('問題の取得に失敗しました：' + error.message);
            return;
        }

        allManageQuestions = questions ?? [];
    }

    // 検索キーワードで絞り込む
    const keyword = searchInput.value.trim().toLowerCase();

    const filteredQuestions = allManageQuestions.filter(question =>
        question.question_text.toLowerCase().includes(keyword) ||
        question.answer_text.toLowerCase().includes(keyword)
    );

    if (filteredQuestions.length === 0) {
        questionList.textContent = '該当する問題はありません。';
        return;
    }

    filteredQuestions.forEach(question => {
        const item = document.createElement('div');

        const questionText = document.createElement('p');
        questionText.textContent = '問題：' + question.question_text;

        const answerText = document.createElement('p');
        answerText.textContent = '答え：' + question.answer_text;

        // 編集ボタン
        const editButton = document.createElement('button');
        editButton.textContent = '編集';

        editButton.addEventListener('click', () => {
            editingQuestionId = question.id;
            questionInput.value = question.question_text;
            answerInput.value = question.answer_text;
            editTitle.textContent = '問題を編集';
            showEdit();
        });

        // 削除ボタン
        const deleteButton = document.createElement('button');
        deleteButton.textContent = '削除';
        deleteButton.classList.add('delete-button');

        deleteButton.addEventListener('click', async () => {
            const confirmed = confirm(
                'この問題と回答履歴を完全に削除しますか？'
            );

            if (!confirmed) return;

            const { error: historyError } = await supabase
                .from('answer_history')
                .delete()
                .eq('question_id', question.id);

            if (historyError) {
                alert('回答履歴の削除に失敗しました：' + historyError.message);
                return;
            }

            const { error: questionError } = await supabase
                .from('questions')
                .delete()
                .eq('id', question.id);

            if (questionError) {
                alert('問題の削除に失敗しました：' + questionError.message);
                return;
            }

            alert('問題を削除しました！');

            allManageQuestions = allManageQuestions.filter(
                q => q.id !== question.id
            );

            await loadQuestions();
        });

        // 問題文・答えをまとめる
        const textArea = document.createElement('div');
        textArea.classList.add('question-item-text');

        textArea.appendChild(questionText);
        textArea.appendChild(answerText);

        // 編集・削除ボタンをまとめる
        const buttonArea = document.createElement('div');
        buttonArea.classList.add('question-item-buttons');

        buttonArea.appendChild(editButton);
        buttonArea.appendChild(deleteButton);

        // 左右に配置
        item.classList.add('question-item');

        item.appendChild(textArea);
        item.appendChild(buttonArea);

        questionList.appendChild(item);
    });
}

// ===================================
// 新しい問題の追加
// ===================================

addQuestionButton.addEventListener('click', () => {
    editingQuestionId = null;

    questionInput.value = '';
    answerInput.value = '';

    editTitle.textContent = '問題を追加';

    showEdit();
});

// ===================================
// 問題の保存・更新
// ===================================

saveQuestionButton.addEventListener('click', async () => {
    const questionText = questionInput.value.trim();
    const answerText = answerInput.value.trim();

    if (!questionText || !answerText) {
        alert('問題文と答えを入力してください。');
        return;
    }

    let error;

    if (editingQuestionId) {
        // 既存問題の更新
        ({ error } = await supabase
            .from('questions')
            .update({
                question_text: questionText,
                answer_text: answerText,
                updated_at: new Date().toISOString()
            })
            .eq('id', editingQuestionId));

    } else {
        // 新しい問題の登録
        ({ error } = await supabase
            .from('questions')
            .insert({
                question_text: questionText,
                answer_text: answerText
            }));
    }

    if (error) {
        alert('保存に失敗しました：' + error.message);
        return;
    }

    alert(
        editingQuestionId
            ? '問題を更新しました！'
            : '問題を登録しました！'
    );

    editingQuestionId = null;

    allManageQuestions = [];

    showManage();
    await loadQuestions();
});

// ===================================
// 編集画面から戻る
// ===================================

cancelEditButton.addEventListener('click', () => {
    editingQuestionId = null;
    showManage();
});

// ===================================
// Service Worker登録
// ===================================

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(registration => {
                console.log(
                    'Service Worker registered:',
                    registration.scope
                );
            })
            .catch(error => {
                console.error(
                    'Service Worker registration failed:',
                    error
                );
            });
    });
}
