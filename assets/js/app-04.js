import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
        import { getDatabase, ref, set, push, remove, update, onValue, off, get } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";
        import { getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";
        import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, setPersistence, browserLocalPersistence, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

        function onValueWithTimeout(query, onData, errorOrOptions, optionsMaybe, timeoutMs) {
            var onError = (typeof errorOrOptions === 'function') ? errorOrOptions : null;
            var options = (errorOrOptions && typeof errorOrOptions === 'object') ? errorOrOptions : optionsMaybe;
            var settled = false;
            var timer = setTimeout(function () {
                if (settled) return;
                settled = true;
                var timeoutError = new Error('Realtime Database read timed out');
                timeoutError.code = 'ysr/read-timeout';
                if (onError) { try { onError(timeoutError); } catch (e) {} }
                else { try { console.warn('[cloud] read timed out'); } catch (e) {} }
            }, Math.max(5000, Number(timeoutMs) || 15000));
            var stop = onValue(query, function (snapshot) {
                if (!settled) { settled = true; clearTimeout(timer); }
                try { onData(snapshot); } catch (e) { console.error('[cloud] data callback failed', e); }
            }, function (error) {
                if (!settled) { settled = true; clearTimeout(timer); }
                if (onError) { try { onError(error); } catch (e) {} }
                else { try { console.warn('[cloud] read failed', error && error.code || 'unknown'); } catch (e) {} }
            }, options);
            return function () { clearTimeout(timer); try { stop(); } catch (e) {} };
        }


        const firebaseConfig = {
            apiKey: "AIzaSyD375zj4KGittFjn7YEWgnWNScHCJ05zog",
            authDomain: "yousrychat.firebaseapp.com",
            databaseURL: "https://yousrychat-default-rtdb.firebaseio.com",
            projectId: "yousrychat",
            storageBucket: "yousrychat.firebasestorage.app",
            messagingSenderId: "460132050718",
            appId: "1:460132050718:web:224eb6a88439c8fb634b0f",
            measurementId: "G-EDETBCNDLG"
        };

        let myDeviceId = localStorage.getItem('yousry_academy_device_id_v1') || 'DEV-LOCAL';
        window.__ysrSetDeviceId = function (uid) {
            if (!uid) return false;
            try {
                // ممنوع نكتب معرّف الحساب على معرّف جهاز المشرف — كان بيضيّع لوحة الأدمن بعد أول تحديث
                var curDev = localStorage.getItem('yousry_academy_device_id_v1') || '';
                var curIsMaster = false;
                try { curIsMaster = (typeof window.ysrIsMasterDevice === 'function') ? !!window.ysrIsMasterDevice(curDev) : false; } catch (e) { curIsMaster = false; }
                if (curIsMaster && curDev !== uid) return false;
                if (localStorage.getItem('yousry_academy_device_id_v1') === uid && myDeviceId === uid) return false;
                localStorage.setItem('yousry_academy_device_id_v1', uid);
                myDeviceId = uid;
                ['current-device-id-badge', 'welcome-modal-device'].forEach(function (id) {
                    const el = document.getElementById(id);
                    if (el) el.textContent = uid;
                });
                return true;
            } catch (e) { return false; }
        };
        // activeAppPage معرّف في السكوب العام (اسكريبت الحسابات) — ممنوع نعرّفه هنا تاني
        let fixedAccountName = '';
        // أي اسم بيتعرض في الدردشة يعدي على الفلتر ده: ممنوع إيميل ولا اسم صاحب المنصة يبان لحد
        window.ysrSafeName = function (v, fallback) {
            var raw = String(v == null ? '' : v).trim();
            var fb = fallback || 'عضو';
            if (!raw) return fb;
            if (raw.indexOf('@') !== -1 || /yousrykhalid/i.test(raw)) return fb;
            var base = raw.split('(')[0].replace(/\s+/g, ' ').trim();
            var lb = base.toLowerCase();
            var OWNER = ['يسري خالد عيد 1', 'يسري خالد عيد', 'يسري خالد', 'يسري خايد', 'الباشمهندس يسري', 'يسري',
                         'yousry khalid', 'eng. yousry khalid', 'yousry', 'منصة يسري'];
            if (OWNER.indexOf(base) !== -1 || OWNER.indexOf(lb) !== -1) return 'المشرف';
            return raw;
        };
        /* الاسم الأول بس — للوحة الأبطال وقائمة الغرفة (مفيش إيميل ولا رقم موبايل) */
        window.ysrFirstName = function (v, fallback) {
            var safe = window.ysrSafeName(v, fallback || 'طالب');
            if (!safe || safe === 'المشرف' || safe === 'أنت') return safe || 'طالب';
            var first = String(safe).split(/[\s\-_]+/).filter(Boolean)[0] || safe;
            first = first.replace(/[\d+]/g, '').trim();
            if (!first) return 'طالب';
            return first.length > 14 ? first.slice(0, 14) : first;
        };
        let myChatDisplayName = localStorage.getItem('yousry_chat_active_name') || '';
        let displayRoomCode = localStorage.getItem('yousry_room_code_display') || 'Yousry2026';
        let chatSoundEnabled = true;
        let lastKnownMessageCount = -1;

        let rtdb = null;
        let isCloudConnected = false;

        let __ysrActivityUnsub = null;
        let __ysrActivityUid = '';
        window.ysrSubscribeActivityCloud = function () {
            var user = window.currentUser || null;
            var uid = user && (user.uid || user.email) || '';
            if (!rtdb || !uid) {
                window.__ysrActivityCloud = { status: 'error', sessions: null };
                try { if (window.renderLearningActivityChart) window.renderLearningActivityChart(); } catch (e) {}
                return;
            }
            if (__ysrActivityUid === uid && __ysrActivityUnsub) return;
            try { if (__ysrActivityUnsub) __ysrActivityUnsub(); } catch (e) {}
            __ysrActivityUid = uid;
            window.__ysrActivityCloud = { status: 'loading', sessions: null };
            var activityRef;
            try { activityRef = ref(rtdb, 'users/' + uid + '/activity/sessions'); }
            catch (e) {
                window.__ysrActivityCloud = { status: 'error', sessions: null };
                try { if (window.renderLearningActivityChart) window.renderLearningActivityChart(); } catch (x) {}
                return;
            }
            __ysrActivityUnsub = onValueWithTimeout(activityRef, function (snap) {
                var value = snap && snap.exists && snap.exists() ? snap.val() : null;
                var sessions = Array.isArray(value) ? value : (value && typeof value === 'object' ? Object.keys(value).sort().map(function (k) { return value[k]; }) : []);
                window.__ysrActivityCloud = { status: 'ready', sessions: sessions };
                try { if (window.renderLearningActivityChart) window.renderLearningActivityChart(); } catch (e) {}
            }, function (error) {
                window.__ysrActivityCloud = { status: 'error', sessions: null, code: error && error.code || 'read-failed' };
                try { if (window.renderLearningActivityChart) window.renderLearningActivityChart(); } catch (e) {}
            }, null, 15000);
            try { if (window.renderLearningActivityChart) window.renderLearningActivityChart(); } catch (e) {}
        };

        let currentMessagesRef = null;
        let currentPresenceRef = null;
        let currentMetaRef = null;

        let allCachedMessages = [];
        let latestPresenceMap = {};
        /* Note sharing is limited to account UIDs visible in the current room history. */
        window.ysrGetNoteShareContacts = function () {
            const me = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ||
                (window.currentUser && window.currentUser.uid) || '';
            if (!me) return [];
            const contacts = new Map();
            (Array.isArray(allCachedMessages) ? allCachedMessages : []).forEach(function (msg) {
                if (!msg || msg.pending) return;
                const uid = String(msg.accountUid || '').trim();
                if (!uid || uid === me || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return;
                const name = window.ysrSafeName(msg.accountName || msg.sender || 'طالب', 'طالب');
                if (!contacts.has(uid)) contacts.set(uid, { uid: uid, name: name });
            });
            return Array.from(contacts.values());
        };
        let latestDevicesMap = {};
        let stagedImages = [];
        let stagedFiles = [];
        let replyingToMsg = null;
        let activeReactionMenuMsgId = null;
        let typingClearTimer = null;

        let mediaRecorder = null;
        let audioChunks = [];
        let recordingInterval = null;
        let recordingSeconds = 0;
        let isVoicePaused = false;
        let voiceStream = null;
        let voiceAnalyserCtx = null;
        let voiceAnimFrame = null;

        const QUICK_EMOJIS = [
            '😀','😂','🤣','😍','🥰','😎','🤩','🥳','🤔','🫡',
            '😭','😤','🔥','💯','✨','⚡','💪','👏','🙌','🤝',
            '❤️','💚','💛','💙','🖤','💔','🎉','🏆','🥇','🎯',
            '📚','📖','✏️','📝','🧠','🧪','📐','⏰','☕','🤲'
        ];
        const REACTION_EMOJIS = ['❤️', '😂', '🔥', '👍', '👏', '😮', '😢'];

        function updateActiveChatIdentityUI() {
            const pill = document.getElementById('active-chat-identity-pill');
            if (pill) pill.textContent = `تتحدث باسم: ${window.ysrSafeName(myChatDisplayName, 'طالب')}`;
            localStorage.setItem('yousry_chat_active_name', myChatDisplayName);
        }

        window.initChatIdentitySlots = function(accountName) {
            fixedAccountName = (accountName && String(accountName).trim()) ? String(accountName).trim() : 'طالب';
            const fixedDisp = document.getElementById('fixed-chat-name-display');
            if (fixedDisp) fixedDisp.textContent = fixedAccountName;

            for (let i = 1; i <= 3; i++) {
                const inp = document.getElementById(`custom-name-slot-${i}`);
                const savedSlot = localStorage.getItem(`yousry_chat_slot_${i}`) || '';
                if (inp) inp.value = savedSlot;
            }

            var __rawChatName = (localStorage.getItem('yousry_chat_active_name') || '').trim();
            const __storedChatName = (__rawChatName.indexOf('@') !== -1 || /yousrykhalid/i.test(__rawChatName)) ? '' : __rawChatName;
            if (!__storedChatName && __rawChatName) { try { localStorage.removeItem('yousry_chat_active_name'); } catch (e) {} }
            const __isHisAccount = /يسري/.test(String(accountName || ''));
            if (!__storedChatName || (!__isHisAccount && __storedChatName === 'يسري خالد عيد')) {
                myChatDisplayName = fixedAccountName;
                try { localStorage.setItem('yousry_chat_active_name', myChatDisplayName); } catch (e) {}
            }
            updateActiveChatIdentityUI();
        };

        window.selectFixedChatSlot = function() {
            myChatDisplayName = fixedAccountName;
            updateActiveChatIdentityUI();
            window.syncMyPresenceToCloud();
            renderRoomMessages(allCachedMessages);
            showToast(`تم التبديل للاسم الثابت: ${window.ysrSafeName(myChatDisplayName, 'طالب')} 🔒`, '👤');
        };

        window.selectCustomChatSlot = function(slotNum) {
            const inp = document.getElementById(`custom-name-slot-${slotNum}`);
            const val = (inp && inp.value ? inp.value : '').trim();
            if (!val) {
                showToast(`اكتب اسماً في الخانة ${slotNum} أولاً!`, '⚠️');
                if (inp) inp.focus();
                return;
            }
            localStorage.setItem(`yousry_chat_slot_${slotNum}`, val);
            myChatDisplayName = val;
            updateActiveChatIdentityUI();
            window.syncMyPresenceToCloud();
            renderRoomMessages(allCachedMessages);
            showToast(`تتحدث الآن باسم: ${val} 🎭`, '✨');
        };

        function initEmojiGrid() {
            const grid = document.getElementById('emoji-grid-buttons');
            if (!grid) return;
            grid.innerHTML = QUICK_EMOJIS.map(em => `
                <button type="button" onclick="insertEmojiToInput('${em}')" class="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition transform hover:scale-110 cursor-pointer">
                    ${em}
                </button>
            `).join('');
        }

        window.toggleEmojiPicker = function() {
            document.getElementById('emoji-picker-popover').classList.toggle('hidden');
        };

        window.insertEmojiToInput = function(emoji) {
            const input = document.getElementById('room-chat-input');
            input.value += emoji;
            input.focus();
            window.notifyTypingStatus();
        };

        function compressImageToDataURL(file, maxDim = 960, quality = 0.72) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = new Image();
                    img.onload = () => {
                        let w = img.width;
                        let h = img.height;
                        if (w > maxDim || h > maxDim) {
                            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                            else { w = Math.round((w * maxDim) / h); h = maxDim; }
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, w, h);
                        resolve(canvas.toDataURL('image/jpeg', quality));
                    };
                    img.onerror = reject;
                    img.src = e.target.result;
                };
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        function readFileAsDataURL(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        function formatFileSize(bytes) {
            if (!bytes) return '0 B';
            if (bytes < 1024) return bytes + ' B';
            if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
            return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
        }

        function updateStagingUI() {
            const area = document.getElementById('attachments-staging-area');
            const imgGrid = document.getElementById('staged-images-grid');
            const fileList = document.getElementById('staged-files-list');
            const countsLabel = document.getElementById('staging-counts-label');
            const imgBadge = document.getElementById('img-badge-count');
            const fileBadge = document.getElementById('file-badge-count');

            if (stagedImages.length > 0) {
                imgBadge.textContent = stagedImages.length;
                imgBadge.classList.remove('hidden');
            } else {
                imgBadge.classList.add('hidden');
            }

            if (stagedFiles.length > 0) {
                fileBadge.textContent = stagedFiles.length;
                fileBadge.classList.remove('hidden');
            } else {
                fileBadge.classList.add('hidden');
            }

            if (stagedImages.length === 0 && stagedFiles.length === 0) {
                area.classList.add('hidden');
                return;
            }

            area.classList.remove('hidden');
            countsLabel.textContent = `${stagedImages.length}/4 صور • ${stagedFiles.length}/4 ملفات`;

            imgGrid.innerHTML = stagedImages.map((img, idx) => `
                <div class="relative w-16 h-16 rounded-xl overflow-hidden border border-brand-500/40 shrink-0 group">
                    <img src="${img.dataUrl}" class="w-full h-full object-cover">
                    <button type="button" onclick="removeStagedImage(${idx})" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center shadow cursor-pointer">✕</button>
                </div>
            `).join('');

            fileList.innerHTML = stagedFiles.map((f, idx) => `
                <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-midnight-900 border border-slate-300 dark:border-slate-700 text-[11px] font-bold">
                    <span>📄</span>
                    <span class="max-w-[130px] truncate">${escapeHTML(f.name)}</span>
                    <span class="text-[9px] text-slate-400">(${f.sizeLabel})</span>
                    <button type="button" onclick="removeStagedFile(${idx})" class="text-rose-500 font-black mr-1 cursor-pointer">✕</button>
                </div>
            `).join('');
        }

        window.handleImagesSelected = async function(event) {
            const files = Array.from(event.target.files || []);
            event.target.value = '';
            if (!files.length) return;

            const remaining = 4 - stagedImages.length;
            if (remaining <= 0) {
                showToast('الحد الأقصى هو 4 صور في الرسالة الواحدة 🖼️', '⚠️');
                return;
            }
            const toProcess = files.slice(0, remaining);
            for (const file of toProcess) {
                try {
                    const dataUrl = await compressImageToDataURL(file);
                    stagedImages.push({ name: file.name, dataUrl });
                } catch (err) {}
            }
            updateStagingUI();
        };

        window.handleFilesSelected = async function(event) {
            const files = Array.from(event.target.files || []);
            event.target.value = '';
            if (!files.length) return;

            const remaining = 4 - stagedFiles.length;
            if (remaining <= 0) {
                showToast('الحد الأقصى هو 4 ملفات في الرسالة الواحدة 📎', '⚠️');
                return;
            }
            const toProcess = files.slice(0, remaining);
            for (const file of toProcess) {
                if (file.size > 4 * 1024 * 1024) {
                    showToast(`الملف "${file.name}" أكبر من 4 ميجابايت`, '⚠️');
                    continue;
                }
                try {
                    const dataUrl = await readFileAsDataURL(file);
                    stagedFiles.push({
                        name: file.name,
                        sizeLabel: formatFileSize(file.size),
                        mimeType: file.type || 'application/octet-stream',
                        dataUrl
                    });
                } catch (err) {}
            }
            updateStagingUI();
        };

        window.removeStagedImage = function(idx) { stagedImages.splice(idx, 1); updateStagingUI(); };
        window.removeStagedFile = function(idx) { stagedFiles.splice(idx, 1); updateStagingUI(); };
        window.clearAllStagedAttachments = function() { stagedImages = []; stagedFiles = []; updateStagingUI(); };

        window.toggleSearchChatBox = function() {
            const bar = document.getElementById('chat-search-bar');
            bar.classList.toggle('hidden');
            if (!bar.classList.contains('hidden')) {
                document.getElementById('chat-search-input').focus();
            } else {
                document.getElementById('chat-search-input').value = '';
                renderRoomMessages(allCachedMessages);
            }
        };

        window.filterChatMessages = function() {
            renderRoomMessages(allCachedMessages);
        };

        window.openPollModal = function() { document.getElementById('poll-modal').classList.remove('hidden'); };
        window.closePollModal = function() { document.getElementById('poll-modal').classList.add('hidden'); };

        window.submitRoomPoll = async function(e) {
            e.preventDefault();
            const question = document.getElementById('poll-question-input').value.trim();
            const o1 = document.getElementById('poll-opt-1').value.trim();
            const o2 = document.getElementById('poll-opt-2').value.trim();
            const o3 = document.getElementById('poll-opt-3').value.trim();
            if (!question || !o1 || !o2) return;

            const options = [{ text: o1, votes: {} }, { text: o2, votes: {} }];
            if (o3) options.push({ text: o3, votes: {} });

            closePollModal();
            e.target.reset();
            await pushMessageObjectToCloud({ type: 'poll', text: question, poll: { question, options } });
        };

        window.voteInPoll = async function(msgId, optIndex) {
            const msg = allCachedMessages.find(m => m.id === msgId);
            if (!msg || !msg.poll || !msg.poll.options) return;

            const updatedOptions = msg.poll.options.map((opt, idx) => {
                const votes = { ...(opt.votes || {}) };
                if (idx === optIndex) {
                    if (votes[myDeviceId]) delete votes[myDeviceId];
                    else votes[myDeviceId] = myChatDisplayName;
                } else {
                    delete votes[myDeviceId];
                }
                return { text: opt.text, votes };
            });

            if (rtdb && isCloudConnected) {
                try {
                    const msgRef = ref(rtdb, `yousry_rooms/${getSafeRoomKey()}/messages/${msgId}/poll/options`);
                    await set(msgRef, updatedOptions);
                } catch (e) {}
            } else {
                msg.poll.options = updatedOptions;
                renderRoomMessages(allCachedMessages);
            }
        };

        window.toggleReactionMenu = function(msgId) {
            activeReactionMenuMsgId = activeReactionMenuMsgId === msgId ? null : msgId;
            renderRoomMessages(allCachedMessages);
        };

        window.toggleMessageReaction = async function(msgId, emoji) {
            activeReactionMenuMsgId = null;
            const msg = allCachedMessages.find(m => m.id === msgId);
            if (!msg) return;

            const reactions = { ...(msg.reactions || {}) };
            if (reactions[myDeviceId] === emoji) delete reactions[myDeviceId];
            else reactions[myDeviceId] = emoji;

            if (rtdb && isCloudConnected) {
                try {
                    const rRef = ref(rtdb, `yousry_rooms/${getSafeRoomKey()}/messages/${msgId}/reactions`);
                    await set(rRef, reactions);
                } catch (e) {}
            } else {
                msg.reactions = reactions;
                renderRoomMessages(allCachedMessages);
            }
        };

        window.pinRoomMessage = async function(msgId) {
            const msg = allCachedMessages.find(m => m.id === msgId);
            if (!msg) return;
            const summary = msg.text || (msg.images && msg.images.length ? '🖼️ صورة' : (msg.audioData ? '🎙️ رسالة صوتية' : '📎 مرفق'));
            if (rtdb && isCloudConnected) {
                try {
                    const metaRef = ref(rtdb, `yousry_rooms/${getSafeRoomKey()}/meta/pinned`);
                    await set(metaRef, { msgId, sender: msg.sender, text: summary });
                    showToast('تم تثبيت الرسالة أعلى الغرفة 📌', '📌');
                } catch (e) {}
            }
        };

        window.unpinRoomMessage = async function() {
            if (rtdb && isCloudConnected) {
                try {
                    const metaRef = ref(rtdb, `yousry_rooms/${getSafeRoomKey()}/meta/pinned`);
                    await remove(metaRef);
                } catch (e) {}
            }
            document.getElementById('pinned-message-banner').classList.add('hidden');
        };

        window.deleteRoomMessage = async function(msgId) {
            if (rtdb && isCloudConnected) {
                try {
                    const mRef = ref(rtdb, `yousry_rooms/${getSafeRoomKey()}/messages/${msgId}`);
                    await remove(mRef);
                    showToast('تم حذف الرسالة 🗑️', '🗑️');
                } catch (e) {}
            } else {
                allCachedMessages = allCachedMessages.filter(m => m.id !== msgId);
                renderRoomMessages(allCachedMessages);
            }
        };

        // =====================================================================
        // نظام الفويس نوت (WhatsApp Voice Recording)
        // =====================================================================
        function formatRecordTime(sec) {
            const m = String(Math.floor(sec / 60)).padStart(2, '0');
            const s = String(sec % 60).padStart(2, '0');
            return `${m}:${s}`;
        }

        function startLiveWaveformVisualizer(stream) {
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                voiceAnalyserCtx = new AudioCtx();
                const source = voiceAnalyserCtx.createMediaStreamSource(stream);
                const analyser = voiceAnalyserCtx.createAnalyser();
                analyser.fftSize = 32;
                source.connect(analyser);
                const dataArray = new Uint8Array(analyser.frequencyBinCount);
                const bars = document.querySelectorAll('#voice-waveform-bars .voice-wave-bar');

                function animateBars() {
                    if (!mediaRecorder || mediaRecorder.state === 'inactive') return;
                    if (!isVoicePaused) {
                        analyser.getByteFrequencyData(dataArray);
                        bars.forEach((bar, idx) => {
                            const val = dataArray[idx % dataArray.length] || 30;
                            const pct = Math.max(20, Math.min(100, Math.round((val / 255) * 100)));
                            bar.style.height = pct + '%';
                        });
                    }
                    voiceAnimFrame = requestAnimationFrame(animateBars);
                }
                animateBars();
            } catch (e) {}
        }

        function stopWaveformVisualizer() {
            if (voiceAnimFrame) cancelAnimationFrame(voiceAnimFrame);
            if (voiceAnalyserCtx) { try { voiceAnalyserCtx.close(); } catch (e) {} voiceAnalyserCtx = null; }
        }

        window.startVoiceRecording = async function() {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                showToast('المتصفح لا يدعم تسجيل الصوت', '⚠️');
                return;
            }
            try {
                voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const options = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus' } : {};
                mediaRecorder = new MediaRecorder(voiceStream, options);
                audioChunks = [];
                recordingSeconds = 0;
                isVoicePaused = false;

                mediaRecorder.ondataavailable = (e) => {
                    if (e.data && e.data.size > 0) audioChunks.push(e.data);
                };

                mediaRecorder.start(200);
                startLiveWaveformVisualizer(voiceStream);

                document.getElementById('chat-input-form').classList.add('hidden');
                document.getElementById('voice-recording-bar').classList.remove('hidden');
                document.getElementById('voice-preview-row').classList.add('hidden');
                document.getElementById('voice-paused-label').classList.add('hidden');
                document.getElementById('voice-rec-dot').classList.add('recording-dot');
                document.getElementById('voice-pause-resume-btn').textContent = '⏸️';
                document.getElementById('voice-record-timer').textContent = '00:00';

                clearInterval(recordingInterval);
                recordingInterval = setInterval(() => {
                    if (!isVoicePaused) {
                        recordingSeconds++;
                        document.getElementById('voice-record-timer').textContent = formatRecordTime(recordingSeconds);
                        if (recordingSeconds >= 120) window.stopAndSendVoiceRecording();
                    }
                }, 1000);
            } catch (err) {
                showToast('يرجى السماح بصلاحية الميكروفون لتسجيل رسالة صوتية 🎙️', '🎙️');
            }
        };

        window.togglePauseVoiceRecording = function() {
            if (!mediaRecorder) return;
            const pauseBtn = document.getElementById('voice-pause-resume-btn');
            const pausedLabel = document.getElementById('voice-paused-label');
            const recDot = document.getElementById('voice-rec-dot');
            const previewRow = document.getElementById('voice-preview-row');
            const previewAudio = document.getElementById('voice-preview-audio');

            if (!isVoicePaused && mediaRecorder.state === 'recording') {
                mediaRecorder.pause();
                isVoicePaused = true;
                pauseBtn.textContent = '▶️';
                pausedLabel.classList.remove('hidden');
                recDot.classList.remove('recording-dot');

                if (audioChunks.length > 0) {
                    const tempBlob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
                    previewAudio.src = URL.createObjectURL(tempBlob);
                    previewRow.classList.remove('hidden');
                }
            } else if (isVoicePaused && mediaRecorder.state === 'paused') {
                mediaRecorder.resume();
                isVoicePaused = false;
                pauseBtn.textContent = '⏸️';
                pausedLabel.classList.add('hidden');
                recDot.classList.add('recording-dot');
                previewRow.classList.add('hidden');
            }
        };

        window.stopAndSendVoiceRecording = function() {
            if (!mediaRecorder) return;
            clearInterval(recordingInterval);
            stopWaveformVisualizer();
            const durText = formatRecordTime(Math.max(1, recordingSeconds));

            mediaRecorder.onstop = () => {
                const audioBlob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
                if (voiceStream) voiceStream.getTracks().forEach(t => t.stop());
                const reader = new FileReader();
                reader.onloadend = async () => {
                    await pushMessageObjectToCloud({
                        type: 'voice',
                        text: '',
                        audioData: reader.result,
                        audioDuration: durText
                    });
                };
                reader.readAsDataURL(audioBlob);
                resetVoiceBarUI();
            };

            if (mediaRecorder.state !== 'inactive') mediaRecorder.stop();
            else resetVoiceBarUI();
        };

        window.cancelVoiceRecording = function() {
            clearInterval(recordingInterval);
            stopWaveformVisualizer();
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                mediaRecorder.onstop = () => {};
                mediaRecorder.stop();
            }
            if (voiceStream) voiceStream.getTracks().forEach(t => t.stop());
            audioChunks = [];
            resetVoiceBarUI();
            showToast('تم إلغاء التسجيل الصوتي', '🗑️');
        };

        function resetVoiceBarUI() {
            mediaRecorder = null;
            isVoicePaused = false;
            document.getElementById('voice-recording-bar').classList.add('hidden');
            document.getElementById('voice-preview-row').classList.add('hidden');
            document.getElementById('chat-input-form').classList.remove('hidden');
        }

        // =====================================================================
        // نظام الإدارة المركزي للأجهزة + تقارير المشاهدة التفصيلية للمشرفين
        // =====================================================================
        window.registerCurrentDeviceInCloud = async function(userObj) {
            if (!userObj) return;
            try {
                if (rtdb && window.__ysrApi && window.__ysrApi.get) {
                    const deadSnap = await window.__ysrApi.get(window.__ysrApi.ref(rtdb, 'yousry_deleted_devices/' + myDeviceId));
                    if (deadSnap && deadSnap.exists && deadSnap.exists()) { return; }
                }
            } catch (e) {}
            const isAdminDev = checkIsAdminAccount(userObj.name, userObj.email) || Boolean((latestDevicesMap[myDeviceId] || {}).isAdminDevice);
            const telemetry = typeof window.getMyDeviceTelemetry === 'function' ? window.getMyDeviceTelemetry() : {};

            const devRecord = {
                deviceId: myDeviceId,
                studentName: userObj.name,
                grade: userObj.grade || 'الصف الثالث الثانوي',
                year: userObj.year || '2026 / 2027',
                deviceInfo: getDeviceInfoString(),
                isAdminDevice: isAdminDev,
                lastSeen: Date.now(),
                telemetry
            };

            latestDevicesMap[myDeviceId] = { ...(latestDevicesMap[myDeviceId] || {}), ...devRecord };
            window.refreshDevicesViewUI();
            if (rtdb) {
                try {
                    const devRef = ref(rtdb, `yousry_platform_devices/${myDeviceId}`);
                    onValueWithTimeout(devRef, (snap) => {
                        const existing = snap.val();
                        if (existing && existing.blocked && !isAdminDev) {
                            alert('⛔ تم حظر هذا الجهاز من قِبل المشرف العام للمنصة.');
                            logoutUser();
                            return;
                        }
                    }, { onlyOnce: true });

                    await update(devRef, devRecord);
                } catch (e) {}
            }
        };
        // نافذة التقرير التفصيلي لكل جهاز (فتح إمتى، قفل إمتى، سمع قد إيه وسمع إيه، حظر، مسح، إضافة مشرف)
        // =====================================================================
        // التنقل بين صفحات المنصة
        // =====================================================================
        window.switchAppPage = function(pageName) {
            document.dispatchEvent(new CustomEvent('monazzam-page-change', { detail: pageName }));
            activeAppPage = pageName;
            const studyView = document.getElementById('page-study-view');
            const aiView = document.getElementById('page-ai-view');
            const coursesView = document.getElementById('page-courses-view');
            const roomView = document.getElementById('page-room-view');
            const deenView = document.getElementById('page-deen-view');
            const notesView = document.getElementById('page-notes-view');
            const settingsView = document.getElementById('page-settings-view');
            const mistakesView = document.getElementById('page-mistakes-view');

            [studyView, aiView, coursesView, roomView, deenView, notesView, settingsView, mistakesView].forEach(el => {
                if (el) { el.classList.add('hidden'); el.style.display = 'none'; }
            });

            document.querySelectorAll('.app-nav-tab').forEach(btn => {
                btn.className = 'app-nav-tab flex items-center gap-2 px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-midnight-800 text-xs sm:text-sm font-extrabold transition relative shrink-0 cursor-pointer';
            });

            const activeBtn = document.getElementById(`nav-tab-${pageName}`);
            if (activeBtn) {
                activeBtn.className = 'app-nav-tab flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs sm:text-sm font-black shadow transition relative shrink-0 cursor-pointer';
            }

            const targetPage = document.getElementById('page-' + pageName + '-view');
            if (targetPage && targetPage.getAttribute('data-section-off') === '1' && pageName !== 'study') {
                showToast('القسم ده مقفول من إعدادات المنصة 🔒', '🔒');
                activeAppPage = 'study';
                return window.switchAppPage('study');
            }
            function showOnly(el) {
                if (!el) return;
                el.classList.remove('hidden');
                el.style.display = 'block';
                try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) {}
            }

            if (pageName === 'study') showOnly(studyView);
            else if (pageName === 'ai') showOnly(aiView);
            else if (pageName === 'deen') {
                showOnly(deenView);
            } else if (pageName === 'notes') {
                showOnly(notesView);
                try { if (window.ysrNotesOpen) window.ysrNotesOpen(); } catch (e) {}
            } else if (pageName === 'mistakes') {
                showOnly(mistakesView);
                try { if (window.ysrMistakesOpen) window.ysrMistakesOpen(); } catch (e) {}
            } else if (pageName === 'settings') {
                showOnly(settingsView);
                try { if (window.ysrSettingsRefresh) window.ysrSettingsRefresh(); } catch (e) {}
            }
            else if (pageName === 'courses') {
                showOnly(coursesView);
                if (typeof renderCourses === 'function') renderCourses();
            } else if (pageName === 'room') {
                showOnly(roomView);
                document.getElementById('room-unread-dot').classList.add('hidden');
                markAllIncomingMessagesAsRead();
                try { if (window.ysrRefreshRoomModeration) window.ysrRefreshRoomModeration(); } catch (e) {}
                const chatBox = document.getElementById('room-chat-messages');
                if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
            }
        };

        // =====================================================================
        // نظام غرفة الدردشة السحابية + مؤشر الكتابة + علامتين صح حمرا / فاضية
        // =====================================================================
        function getSafeRoomKey() {
            const raw = (displayRoomCode || 'Yousry2026').trim();
            return raw.replace(/[.#$\[\]\/]/g, '_') || 'Yousry2026';
        }

        window.joinCustomRoom = function() {
            const inp = document.getElementById('room-code-input');
            const newCode = (inp && inp.value ? inp.value : '').trim();
            if (!newCode) return;
            displayRoomCode = newCode;
            localStorage.setItem('yousry_room_code_display', displayRoomCode);
            lastKnownMessageCount = -1;
            subscribeToRoomCloud();
            showToast(`تم الانضمام لغرفة: ${displayRoomCode} 🤝`, '🤝');
        };

        function playSoftMessageBeep() {
            if (!chatSoundEnabled) return;
            try { if (navigator.vibrate) navigator.vibrate([90, 60, 90]); } catch (e) {}
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                const ctx = new AudioCtx();
                const t0 = ctx.currentTime;
                /* نغمة «دينج-دونج» زي الواتساب: نوتتين قصيرتين */
                [{ f: 1046.5, t: 0.00 }, { f: 784.0, t: 0.15 }].forEach(function (n) {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(n.f, t0 + n.t);
                    gain.gain.setValueAtTime(0.0001, t0 + n.t);
                    gain.gain.exponentialRampToValueAtTime(0.18, t0 + n.t + 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + 0.34);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(t0 + n.t);
                    osc.stop(t0 + n.t + 0.36);
                });
                setTimeout(function () { try { ctx.close(); } catch (e) {} }, 1000);
            } catch (e) {}
        }

        window.toggleChatSound = function() {
            chatSoundEnabled = !chatSoundEnabled;
            const btn = document.getElementById('chat-sound-toggle');
            if (btn) btn.textContent = chatSoundEnabled ? '🔔' : '🔕';
        };

        window.setReplyToMessage = function(msgId) {
            const found = allCachedMessages.find(m => m.id === msgId);
            if (!found) return;
            replyingToMsg = {
                id: found.id,
                sender: found.sender,
                text: found.text || (found.images && found.images.length ? '🖼️ صورة' : (found.audioData ? '🎙️ فويس نوت' : '📎 ملف'))
            };
            document.getElementById('reply-preview-sender').textContent = `الرد على ${replyingToMsg.sender}`;
            document.getElementById('reply-preview-text').textContent = replyingToMsg.text;
            document.getElementById('reply-preview-bar').classList.remove('hidden');
            document.getElementById('room-chat-input').focus();
        };

        window.cancelReply = function() {
            replyingToMsg = null;
            document.getElementById('reply-preview-bar').classList.add('hidden');
        };

        // تعليم كافة الرسائل الواردة بأنها "تمت مشاهدتها" لتظهر العلامتان باللون الأحمر عند المرسل
        async function markAllIncomingMessagesAsRead() {
            if (!rtdb || !isCloudConnected || activeAppPage !== 'room') return;
            const roomKey = getSafeRoomKey();
            for (const m of allCachedMessages) {
                if (m.deviceId !== myDeviceId) {
                    const seenBy = m.seenBy || {};
                    if (!seenBy[myDeviceId]) {
                        try {
                            await set(ref(rtdb, `yousry_rooms/${roomKey}/messages/${m.id}/seenBy/${myDeviceId}`), myChatDisplayName);
                        } catch (e) {}
                    }
                }
            }
        }

        function renderRoomMessages(messages) {
            const container = document.getElementById('room-chat-messages');
            if (!container) return;

            const searchQ = (document.getElementById('chat-search-input')?.value || '').trim().toLowerCase();
            const filtered = searchQ
                ? messages.filter(m =>
                    (m.text && m.text.toLowerCase().includes(searchQ)) ||
                    (m.sender && m.sender.toLowerCase().includes(searchQ)) ||
                    (m.files && m.files.some(f => f.name.toLowerCase().includes(searchQ)))
                  )
                : messages;

            if (filtered.length === 0) {
                const welcome = !searchQ ? `
                  <div class="ysr-welcome">
                    <h4>الغرفة فتحت أبوابها</h4>
                    <p>هنا بنذاكر مع بعض. اسأل في أي حاجة واقفة قدامك، أو افتح موضوع، أو سيب سطر يشجّع اللي جاي بعده.
                       مفيش سؤال صغير، ومفيش حد بيتحاسب على إنه مش فاهم.</p>
                    <p class="sig">— منظم</p>
                  </div>` : '';
                container.innerHTML = welcome + `<div class="text-slate-400">${(window.ysrEmptyHTML ? window.ysrEmptyHTML('', searchQ ? 'مفيش رسالة بالكلمة دي' : 'ابعت أول رسالة', searchQ ? 'جرّب كلمة تانية، أو امسح البحث وشوف الغرفة كلها.' : 'الغرفة مستنية أول سطر منك.') : 'لا توجد رسائل مطابقة')}</div>`;
                return;
            }

            container.innerHTML = filtered.map(m => {
                const isMine = m.deviceId === myDeviceId;
                const timeStr = m.timestamp ? new Date(m.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '';

                // علامتين صح: حمراء (text-rose-400 font-black) إذا شافها أي شخص آخر، وفاضية (opacity-45) إذا لم يشاهدها أحد بعد
                const seenCount = m.seenBy ? Object.keys(m.seenBy).filter(id => id !== m.deviceId).length : 0;
                const isSeenByOther = seenCount > 0;
                const ticksHTML = isMine
                    ? `<span title="${isSeenByOther ? 'تمت المشاهدة' : 'تم الإرسال ولم تُشاهد بعد'}" class="text-xs font-black tracking-tighter ${isSeenByOther ? 'text-rose-400 drop-shadow-sm' : 'text-white/40'}">✓✓</span>`
                    : '';

                let imagesHTML = '';
                if (m.images && m.images.length > 0) {
                    const cols = m.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2';
                    imagesHTML = `
                        <div class="grid ${cols} gap-1.5 mt-1.5">
                            ${m.images.map(img => `
                                <img src="${img.dataUrl}" onclick="openLightbox('${img.dataUrl}')" alt="صورة" class="w-full max-h-52 object-cover rounded-xl cursor-zoom-in border border-white/15 hover:opacity-95 transition">
                            `).join('')}
                        </div>
                    `;
                }

                let filesHTML = '';
                if (m.files && m.files.length > 0) {
                    filesHTML = `
                        <div class="space-y-1.5 mt-1.5">
                            ${m.files.map(f => `
                                <a href="${f.dataUrl}" download="${escapeHTML(f.name)}" class="flex items-center justify-between gap-2 p-2.5 rounded-xl ${isMine ? 'bg-black/20 hover:bg-black/30 text-white' : 'bg-slate-100 dark:bg-midnight-900 hover:bg-brand-500/10'} border border-white/10 text-xs transition">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <span class="text-base">📄</span>
                                        <div class="min-w-0">
                                            <p class="font-black truncate">${escapeHTML(f.name)}</p>
                                            <span class="text-[10px] opacity-75">${escapeHTML(f.sizeLabel || '')}</span>
                                        </div>
                                    </div>
                                    <span class="px-2 py-1 rounded-lg bg-brand-500 text-white text-[10px] font-black shrink-0">⬇️ تحميل</span>
                                </a>
                            `).join('')}
                        </div>
                    `;
                }

                let voiceHTML = '';
                if (m.audioData) {
                    voiceHTML = `
                        <div class="flex items-center gap-2 p-2 rounded-xl ${isMine ? 'bg-black/20' : 'bg-slate-100 dark:bg-midnight-900'} mt-1">
                            <span class="text-base">🎙️</span>
                            <audio controls src="${m.audioData}" class="h-8 max-w-[210px] sm:max-w-[240px]"></audio>
                            ${m.audioDuration ? `<span class="text-[10px] font-black opacity-80" dir="ltr">${escapeHTML(m.audioDuration)}</span>` : ''}
                        </div>
                    `;
                }

                let pollHTML = '';
                if (m.poll && m.poll.options) {
                    const totalVotes = m.poll.options.reduce((acc, o) => acc + Object.keys(o.votes || {}).length, 0);
                    pollHTML = `
                        <div class="mt-2 p-3 rounded-2xl ${isMine ? 'bg-black/20' : 'bg-slate-100 dark:bg-midnight-900'} space-y-2 min-w-[230px]">
                            <p class="text-xs font-black text-amber-400 flex items-center gap-1"><span>📊</span><span>${escapeHTML(m.poll.question)}</span></p>
                            <div class="space-y-1.5">
                                ${m.poll.options.map((opt, idx) => {
                                    const vCount = Object.keys(opt.votes || {}).length;
                                    const pct = totalVotes === 0 ? 0 : Math.round((vCount / totalVotes) * 100);
                                    const iVoted = opt.votes && opt.votes[myDeviceId];
                                    return `
                                        <button type="button" onclick="voteInPoll('${m.id}', ${idx})" class="w-full text-right p-2 rounded-xl border ${iVoted ? 'border-amber-400 bg-amber-400/20' : 'border-white/15 bg-white/5'} relative overflow-hidden transition cursor-pointer">
                                            <div class="flex items-center justify-between text-xs font-extrabold relative z-10">
                                                <span>${iVoted ? '✅ ' : ''}${escapeHTML(opt.text)}</span>
                                                <span class="tabular-nums">${pct}% (${vCount})</span>
                                            </div>
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `;
                }

                const reactionEntries = Object.values(m.reactions || {});
                let reactionsBadgeHTML = '';
                if (reactionEntries.length > 0) {
                    const counts = {};
                    reactionEntries.forEach(e => { counts[e] = (counts[e] || 0) + 1; });
                    reactionsBadgeHTML = `
                        <div class="flex items-center gap-1 mt-1 flex-wrap">
                            ${Object.entries(counts).map(([em, cnt]) => `
                                <span class="px-1.5 py-0.5 rounded-full bg-white dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 text-[11px] font-black shadow-sm">${em} ${cnt > 1 ? cnt : ''}</span>
                            `).join('')}
                        </div>
                    `;
                }

                return `
                    <div class="flex flex-col ${isMine ? 'items-end' : 'items-start'} group relative">
                        <div class="max-w-[85%] sm:max-w-[74%] rounded-2xl px-4 py-2.5 shadow-sm relative ${
                            isMine
                                ? 'bg-brand-600 text-white rounded-tl-sm'
                                : 'bg-white dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-tr-sm'
                        }">
                            <div class="flex items-center justify-between gap-3 mb-1">
                                <span class="text-[11px] font-black ${isMine ? 'text-brand-100' : 'text-brand-600 dark:text-brand-400'}">
                                    ${escapeHTML(window.ysrSafeName(isMine ? myChatDisplayName : m.sender, isMine ? 'أنت' : 'عضو'))}${(!isMine && m.accountName && m.accountName !== m.sender && window.ysrSafeName(m.accountName, '') && window.ysrSafeName(m.accountName, '') !== window.ysrSafeName(m.sender, '')) ? `<span class="text-[9px] font-bold opacity-70"> (${escapeHTML(window.ysrSafeName(m.accountName, ''))})</span>` : ''}
                                </span>
                                <div class="flex items-center gap-1.5">
                                    <span class="text-[10px] opacity-75 tabular-nums">${timeStr}</span>
                                    ${ticksHTML}
                                </div>
                            </div>

                            ${m.replyTo ? `
                                <div class="mb-1.5 p-2 rounded-xl text-[11px] border-r-4 ${isMine ? 'bg-black/20 border-amber-300 text-brand-100' : 'bg-slate-100 dark:bg-midnight-900 border-brand-500 text-slate-500'}">
                                    <span class="font-black block">${escapeHTML(window.ysrSafeName(m.replyTo.sender, 'عضو'))}</span>
                                    <p class="truncate">${escapeHTML(m.replyTo.text)}</p>
                                </div>
                            ` : ''}

                            ${m.text ? `<p class="text-xs sm:text-sm font-semibold leading-relaxed whitespace-pre-wrap break-words">${escapeHTML(m.text)}</p>` : ''}
                            ${imagesHTML}
                            ${filesHTML}
                            ${voiceHTML}
                            ${pollHTML}
                        </div>

                        ${reactionsBadgeHTML}

                        ${activeReactionMenuMsgId === m.id ? `
                            <div class="mt-1 p-1.5 rounded-2xl bg-white dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 shadow-xl flex items-center gap-1 z-20">
                                ${REACTION_EMOJIS.map(em => `
                                    <button type="button" onclick="toggleMessageReaction('${m.id}', '${em}')" class="w-7 h-7 rounded-xl hover:bg-slate-100 dark:hover:bg-midnight-700 text-base transition transform hover:scale-125 cursor-pointer">${em}</button>
                                `).join('')}
                            </div>
                        ` : ''}

                        <div class="flex items-center gap-2 mt-1 opacity-75 group-hover:opacity-100 transition text-[10px] font-bold text-slate-400 px-1">
                            <button type="button" onclick="toggleReactionMenu('${m.id}')" class="hover:text-amber-500 cursor-pointer">😊 تفاعل</button>
                            <button type="button" onclick="setReplyToMessage('${m.id}')" class="hover:text-brand-500 cursor-pointer">↩ رد</button>
                            <button type="button" onclick="pinRoomMessage('${m.id}')" class="hover:text-amber-500 cursor-pointer">📌 تثبيت</button>
                            ${(isMine || false) ? `<button type="button" onclick="deleteRoomMessage('${m.id}')" class="hover:text-rose-500 cursor-pointer">🗑️ حذف</button>` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            container.scrollTop = container.scrollHeight;
        }

        function renderRoomMembersAndLeaderboard() {
            const membersGrid = document.getElementById('room-members-grid');
            const lbList = document.getElementById('dynamic-leaderboard-list');
            const typingInd = document.getElementById('partner-typing-indicator');
            const liveBubble = document.getElementById('chat-live-typing-bubble');
            const liveBubbleText = document.getElementById('chat-live-typing-text');
            if (!membersGrid || !lbList) return;

            const now = Date.now();
            const entries = Object.values(latestPresenceMap || {});
            const activeMembers = entries.filter(m => m && (now - (m.lastSeen || 0)) < 120000);

            if (!activeMembers.some(m => m.deviceId === myDeviceId) && typeof window.getMyLiveStudyStats === 'function') {
                activeMembers.unshift({ deviceId: myDeviceId, ...window.getMyLiveStudyStats() });
            }

            // فحص هل أي شخص يكتب حالياً
            const typers = activeMembers.filter(m => m.deviceId !== myDeviceId && m.isTyping && (now - (m.typingAt || 0)) < 5000);
            if (typers.length > 0) {
                const names = typers.map(t => window.ysrSafeName(String(t.displayName || 'عضو').split('(')[0], 'عضو')).join(' و ');
                if (typingInd) {
                    typingInd.textContent = `✍️ ${names} يكتب الآن...`;
                    typingInd.classList.remove('hidden');
                }
                if (liveBubble && liveBubbleText) {
                    liveBubbleText.textContent = `${names} يكتب رسالة الآن...`;
                    liveBubble.classList.remove('hidden');
                }
            } else {
                if (typingInd) typingInd.classList.add('hidden');
                if (liveBubble) liveBubble.classList.add('hidden');
            }

            membersGrid.innerHTML = activeMembers.map(m => {
                const isMe = m.deviceId === myDeviceId;
                const isTypingNow = m.isTyping && (now - (m.typingAt || 0)) < 5000;
                return `
                    <div class="p-3.5 rounded-2xl ${isMe ? 'bg-brand-500/10 border border-brand-500/35' : 'bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-800'} flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="w-3 h-3 rounded-full ${isTypingNow ? 'bg-amber-400 animate-ping' : (m.isTimerActive ? 'bg-amber-400 animate-pulse' : 'bg-brand-500')} shrink-0"></span>
                            <div class="min-w-0">
                                <span class="text-xs sm:text-sm font-black block truncate">${escapeHTML(isMe ? 'أنت' : window.ysrFirstName(m.displayName, 'طالب'))}</span>
                                <span class="text-[11px] ${isTypingNow ? 'text-amber-500 font-black' : 'text-slate-400 font-semibold'} block truncate">
                                    ${isTypingNow ? 'يكتب الآن…' : (m.doneLessons ? 'خلص ' + m.doneLessons + ' درس 📚' : 'متصل الآن')}
                                </span>
                            </div>
                        </div>
                        <span class="text-[11px] font-black px-2.5 py-1 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-300 shrink-0 tabular-nums">
                            ${m.xp || 0} XP
                        </span>
                    </div>
                `;
            }).join('');

            const sorted = [...activeMembers].sort((a, b) => (b.xp || 0) - (a.xp || 0));
            const medals = ['🥇', '🥈', '🥉'];
            lbList.innerHTML = sorted.map((m, idx) => {
                const isMe = m.deviceId === myDeviceId;
                const badge = medals[idx] || `#${idx + 1}`;
                return `
                    <div class="flex items-center justify-between p-3 rounded-2xl ${idx === 0 ? 'bg-amber-500/15 border border-amber-500/40' : 'bg-slate-50 dark:bg-midnight-850 border border-slate-200/80 dark:border-slate-800'}">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="text-lg shrink-0">${badge}</span>
                            <div class="min-w-0">
                                <span class="text-xs sm:text-sm font-black block truncate">${escapeHTML(isMe ? 'أنت' : window.ysrFirstName(m.displayName, 'طالب'))}</span>
                                <span class="text-[10px] text-slate-400 font-bold">دروس منجزة: ${m.doneLessons || 0}</span>
                            </div>
                        </div>
                        <span class="text-xs font-black text-amber-500 tabular-nums shrink-0">${m.xp || 0} XP</span>
                    </div>
                `;
            }).join('');
        }

        async function pushMessageObjectToCloud(payload) {
            const msgObj = {
                deviceId: myDeviceId,
                sender: window.ysrSafeName(myChatDisplayName, 'طالب'),
                accountName: (typeof currentUser !== 'undefined' && currentUser && currentUser.name) ? currentUser.name : myChatDisplayName,
                accountUid: (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : '',
                type: payload.type || 'text',
                text: payload.text || '',
                images: payload.images || null,
                files: payload.files || null,
                audioData: payload.audioData || null,
                audioDuration: payload.audioDuration || null,
                poll: payload.poll || null,
                replyTo: replyingToMsg ? { ...replyingToMsg } : null,
                seenBy: { [myDeviceId]: window.ysrSafeName(myChatDisplayName, 'طالب') },
                timestamp: Date.now()
            };

            cancelReply();
            clearAllStagedAttachments();

            if (rtdb && isCloudConnected) {
                try {
                    const roomKey = getSafeRoomKey();
                    // رسالة الطالب بتستنى موافقة المشرف قبل ما تظهر لأي حد
                    const needReview = !(typeof window.ysrIsStaff === 'function' && window.ysrIsStaff());
                    const newMsgRef = push(ref(rtdb, `yousry_rooms/${roomKey}/${needReview ? 'pending' : 'messages'}`));
                    const newMsgId = newMsgRef.key;
                    await set(newMsgRef, needReview ? Object.assign({}, msgObj, { pending: true }) : msgObj);
                    if (needReview) {
                        showToast('رسالتك وصلت للمشرف — هتظهر في الغرفة بعد ما يوافق عليها ⏳', '⏳');
                        try {
                            const token = window.__ysrApi && window.__ysrApi.auth && window.__ysrApi.auth.currentUser
                                ? await window.__ysrApi.auth.currentUser.getIdToken() : '';
                            fetch('/api/push', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ review: roomKey, msgId: newMsgId, idToken: token }),
                                keepalive: true
                            }).catch(function () {});
                        } catch (e) {}
                    } else {
                        try { if (window.ysrNotifyChatPush) window.ysrNotifyChatPush(roomKey, newMsgId); } catch (e) {}
                    }
                } catch (err) {
                    showToast('تعذر إرسال المرفق للسيرفر، حاول تقليل حجم الملف', '⚠️');
                }
            } else {
                msgObj.id = 'local_' + Date.now();
                allCachedMessages.push(msgObj);
                renderRoomMessages(allCachedMessages);
            }
        }

        // ===== رسايل الطلاب: مفيش رسالة بتظهر لحد ما المشرف يوافق عليها =====
        let currentPendingRef = null;
        let pendingReviewMap = {};
        function ysrCanModerateChat() {
            try {
                return false;
            } catch (e) { return false; }
        }
        function subscribeToPendingReviews() {
            if (!rtdb || !isCloudConnected) return;
            const roomKey = getSafeRoomKey();
            if (currentPendingRef) { try { off(currentPendingRef); } catch (e) {} currentPendingRef = null; }
            if (!ysrCanModerateChat()) { pendingReviewMap = {}; renderPendingReviewPanel(); return; }
            currentPendingRef = ref(rtdb, `yousry_rooms/${roomKey}/pending`);
            onValueWithTimeout(currentPendingRef, (snap) => {
                pendingReviewMap = snap.val() || {};
                renderPendingReviewPanel();
            });
        }
        function renderPendingReviewPanel() {
            const panel = document.getElementById('room-mod-panel');
            const list = document.getElementById('room-mod-list');
            const cnt = document.getElementById('room-mod-count');
            if (!panel || !list) return;
            const allowed = ysrCanModerateChat();
            panel.classList.toggle('hidden', !allowed);
            if (!allowed) return;
            const rows = Object.keys(pendingReviewMap || {}).map(k => ({ id: k, ...(pendingReviewMap[k] || {}) }))
                .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
            if (cnt) cnt.textContent = String(rows.length);
            if (!rows.length) {
                list.innerHTML = '<p class="text-[11px] text-slate-400">مفيش رسايل مستنية موافقة دلوقتي.</p>';
                return;
            }
            list.innerHTML = rows.map(m => {
                const preview = m.text || (m.audioData ? '🎙️ رسالة صوتية' : ((m.images && m.images.length) ? '🖼️ صورة' : ((m.files && m.files.length) ? '📎 مرفق' : (m.poll ? '📊 تصويت' : ''))));
                const when = m.timestamp ? new Date(m.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '';
                return `
                    <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-amber-500/40 space-y-1.5">
                        <div class="flex items-center justify-between gap-2 text-[11px] font-black">
                            <span class="truncate">${escapeHTML(window.ysrSafeName(m.sender, 'طالب'))}</span>
                            <span class="text-slate-400 font-bold tabular-nums">${when}</span>
                        </div>
                        <p class="text-[11px] font-semibold whitespace-pre-wrap break-words">${escapeHTML(preview)}</p>
                        <div class="flex gap-1.5">
                            <button type="button" onclick="ysrApprovePendingMessage('${m.id}')" class="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black cursor-pointer">✅ موافقة ونشر</button>
                            <button type="button" onclick="ysrRejectPendingMessage('${m.id}')" class="py-1.5 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer">❌ رفض</button>
                        </div>
                    </div>`;
            }).join('');
        }
        window.ysrRefreshRoomModeration = function () {
            try { subscribeToPendingReviews(); renderPendingReviewPanel(); } catch (e) {}
        };
        window.ysrApprovePendingMessage = async function (id) {
            if (!ysrCanModerateChat()) return;
            const m = (pendingReviewMap || {})[id];
            if (!m || !rtdb) return;
            try {
                const roomKey = getSafeRoomKey();
                const clean = { ...m };
                delete clean.pending;
                clean.approvedBy = window.ysrSafeName(myChatDisplayName, 'المشرف');
                clean.approvedAt = Date.now();
                await set(ref(rtdb, `yousry_rooms/${roomKey}/messages/${id}`), clean);
                await remove(ref(rtdb, `yousry_rooms/${roomKey}/pending/${id}`));
                try { if (window.ysrNotifyChatPush) window.ysrNotifyChatPush(roomKey, id); } catch (e) {}
                showToast('الرسالة اتنشرت في الغرفة ✅', '✅');
            } catch (e) { showToast('مش قادر أنشر الرسالة', '⚠️'); }
        };
        window.ysrRejectPendingMessage = async function (id) {
            if (!ysrCanModerateChat()) return;
            if (!confirm('ترفض الرسالة دي؟ مش هتظهر في الغرفة.')) return;
            try {
                const roomKey = getSafeRoomKey();
                const m = (pendingReviewMap || {})[id] || {};
                await set(ref(rtdb, `yousry_rooms/${roomKey}/rejected/${id}`), { ...m, rejectedBy: myChatDisplayName, rejectedAt: Date.now() });
                await remove(ref(rtdb, `yousry_rooms/${roomKey}/pending/${id}`));
                showToast('الرسالة اترفضت', '🗑️');
            } catch (e) { showToast('مش قادر أرفض الرسالة', '⚠️'); }
        };

        window.sendRoomMessage = async function(e) {
            e.preventDefault();
            const input = document.getElementById('room-chat-input');
            const text = input.value.trim();

            if (!text && stagedImages.length === 0 && stagedFiles.length === 0) return;

            input.value = '';
            document.getElementById('emoji-picker-popover').classList.add('hidden');
            window.stopTypingStatusNow();

            await pushMessageObjectToCloud({
                type: 'rich',
                text,
                images: stagedImages.length > 0 ? [...stagedImages] : null,
                files: stagedFiles.length > 0 ? [...stagedFiles] : null
            });
        };

        window.sendQuickSticker = async function(text) {
            await pushMessageObjectToCloud({ type: 'text', text });
        };

        window.notifyTypingStatus = function() {
            if (!rtdb || !isCloudConnected) return;
            const roomKey = getSafeRoomKey();
            const myRef = ref(rtdb, `yousry_rooms/${roomKey}/presence/${myDeviceId}`);
            update(myRef, { isTyping: true, typingAt: Date.now(), displayName: window.ysrSafeName(myChatDisplayName, 'طالب') }).catch(() => {});

            clearTimeout(typingClearTimer);
            typingClearTimer = setTimeout(() => {
                window.stopTypingStatusNow();
            }, 3500);
        };

        window.stopTypingStatusNow = function() {
            if (!rtdb || !isCloudConnected) return;
            const roomKey = getSafeRoomKey();
            const myRef = ref(rtdb, `yousry_rooms/${roomKey}/presence/${myDeviceId}`);
            update(myRef, { isTyping: false }).catch(() => {});
        };

        window.saveSharedRoomBoard = function() {
            if (!rtdb || !isCloudConnected) return;
            const text = document.getElementById('shared-room-board').value;
            const roomKey = getSafeRoomKey();
            set(ref(rtdb, `yousry_rooms/${roomKey}/meta/board`), text).catch(() => {});
        };

        window.syncMyPresenceToCloud = function() {
            if (!rtdb || !isCloudConnected || typeof window.getMyLiveStudyStats !== 'function') return;
            const roomKey = getSafeRoomKey();
            const stats = window.getMyLiveStudyStats();
            const myRef = ref(rtdb, `yousry_rooms/${roomKey}/presence/${myDeviceId}`);
            update(myRef, { deviceId: myDeviceId, ...stats }).catch(() => {});
        };

        function subscribeToRoomCloud() {
            if (!rtdb) return;
            const roomKey = getSafeRoomKey();

            if (currentMessagesRef) off(currentMessagesRef);
            if (currentPresenceRef) off(currentPresenceRef);
            if (currentMetaRef) off(currentMetaRef);
            if (currentPendingRef) { try { off(currentPendingRef); } catch (e) {} currentPendingRef = null; }

            currentMessagesRef = ref(rtdb, `yousry_rooms/${roomKey}/messages`);
            onValueWithTimeout(currentMessagesRef, (snapshot) => {
                const val = snapshot.val() || {};
                const list = Object.entries(val).map(([id, data]) => ({ id, ...data }));
                list.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

                if (lastKnownMessageCount !== -1 && list.length > lastKnownMessageCount) {
                    const newest = list[list.length - 1];
                    if (newest && newest.deviceId !== myDeviceId) {
                        playSoftMessageBeep();
                        if (activeAppPage !== 'room') {
                            document.getElementById('room-unread-dot').classList.remove('hidden');
                        }
                    }
                }
                lastKnownMessageCount = list.length;
                allCachedMessages = list;
                renderRoomMessages(allCachedMessages);

                if (activeAppPage === 'room') {
                    markAllIncomingMessagesAsRead();
                }
            });

            currentPresenceRef = ref(rtdb, `yousry_rooms/${roomKey}/presence`);
            onValueWithTimeout(currentPresenceRef, (snapshot) => {
                latestPresenceMap = snapshot.val() || {};
                renderRoomMembersAndLeaderboard();
            });

            currentMetaRef = ref(rtdb, `yousry_rooms/${roomKey}/meta`);
            onValueWithTimeout(currentMetaRef, (snapshot) => {
                const meta = snapshot.val() || {};
                const boardEl = document.getElementById('shared-room-board');
                if (boardEl && document.activeElement !== boardEl && typeof meta.board === 'string') {
                    boardEl.value = meta.board;
                }

                const pinBanner = document.getElementById('pinned-message-banner');
                const pinText = document.getElementById('pinned-message-text');
                if (meta.pinned && meta.pinned.text) {
                    pinText.textContent = `${meta.pinned.sender}: ${meta.pinned.text}`;
                    pinBanner.classList.remove('hidden');
                } else {
                    pinBanner.classList.add('hidden');
                }
            });

            window.syncMyPresenceToCloud();
            subscribeToPendingReviews();
            // آخر غرفة دخلها الطالب (تظهر للمشرف في لوحة الحسابات)
            try {
                if (currentUser && currentUser.uid && rtdb) {
                    update(ref(rtdb, 'users/' + currentUser.uid), { lastRoom: roomKey, lastRoomAt: Date.now() }).catch(function () {});
                }
            } catch (e) {}
        }

        function subscribeToGlobalDevicesAndCoursesCloud() {
            if (!rtdb || window.__globalSubsDone) return;
            window.__globalSubsDone = true;

            onValueWithTimeout(ref(rtdb, 'yousry_promoted_admins'), (snapshot) => {
                window.cloudPromotedAdmins = snapshot.val() || {};
                if (currentUser) enterInternalPlatform();
            });

            onValueWithTimeout(ref(rtdb, 'yousry_platform_devices'), (snapshot) => {
                const raw = snapshot.val() || {};
                const normalized = {};
                Object.entries(raw).forEach(([key, val]) => {
                    if (val && typeof val === 'object') {
                        const devId = val.deviceId || key;
                        normalized[devId] = { ...val, deviceId: devId };
                    }
                });
                latestDevicesMap = normalized;
                const myDev = latestDevicesMap[myDeviceId];
                if (myDev && myDev.blocked && !false) {
                    alert('⛔ تم حظر جهازك من الدخول للمنصة بواسطة المشرف العام.');
                    logoutUser();
                    return;
                }
                window.refreshDevicesViewUI();
            });

            // لو المشرف مسح الجهاز: الطالب يتسجل خروجه فوراً (ويقدر يسجل من جديد بعدها)
            onValueWithTimeout(ref(rtdb, `yousry_deleted_devices/${myDeviceId}`), (snap) => {
                if (!snap.exists()) return;
                remove(ref(rtdb, `yousry_deleted_devices/${myDeviceId}`)).catch(() => {});
                if (currentUser && !false) {
                    window.__suppressTelemetry = true;
                    alert('🗑️ تم حذف حسابك من المنصة بواسطة المشرف. تقدر تسجل من جديد.');
                    logoutUser();
                    setTimeout(() => { window.__suppressTelemetry = false; }, 4000);
                }
            });

            // الكورسات: السحابة هي المرجع الأساسي (إضافة = تظهر عند الكل، مسح = يتمسح عند الكل)
            const applyCoursesSnapshot = (snapshot) => {
                window.__ysrCourseLoadState = { status: 'ready' };
                const val = snapshot.val() || {};
                const cloudCourses = Object.values(val).filter(c => c && c.id !== undefined && !window.__deletedCourseIds.has(String(c.id)));
                const localMap = new Map((appState.courses || []).map(c => [String(c.id), c]));
                const cloudIds = new Set(cloudCourses.map(c => String(c.id)));

                const merged = cloudCourses.map(cc => {
                    const ex = localMap.get(String(cc.id)) || {};
                    return {
                        ...ex, ...cc,
                        coverImage: cc.coverImage || ex.coverImage || '',
                        lessons: Array.isArray(cc.lessons) ? cc.lessons : Object.values(cc.lessons || {}),
                        cloudSynced: true
                    };
                });

                // كورسات محلية مش موجودة في السحابة: لو اتزامنت قبل كده يبقى اتمسحت من المشرف → تتشال. لو لسه ما اترفعتش والمشرف هو اللي عندها → تترفع.
                (appState.courses || []).forEach(c => {
                    if (cloudIds.has(String(c.id)) || window.__deletedCourseIds.has(String(c.id))) return;
                    if (!c.cloudSynced && false && isCloudConnected) {
                        window.syncCourseMetaToCloud(c);
                        merged.push(c);
                    }
                });

                merged.sort((a, b) => b.id - a.id);
                appState.courses = merged;
                saveState();
                if (typeof activeCourseId !== 'undefined' && activeCourseId && !merged.find(c => c.id === activeCourseId)) {
                    try { closeCourseDetailView(); } catch (e) {}
                }
                if (typeof renderCourses === 'function') renderCourses();
            };
            window.ysrRetryCoursesCloud = function () {
                if (!rtdb) {
                    window.__ysrCourseLoadState = { status: 'error' };
                    if (typeof renderCourses === 'function') renderCourses();
                    return;
                }
                try { if (window.__ysrCourseUnsub) window.__ysrCourseUnsub(); } catch (e) {}
                window.__ysrCourseLoadState = { status: 'loading' };
                if (typeof renderCourses === 'function') renderCourses();
                const courseRef = ref(rtdb, 'yousry_platform_courses');
                window.__ysrCourseUnsub = onValueWithTimeout(courseRef, applyCoursesSnapshot, function (error) {
                    window.__ysrCourseLoadState = { status: 'error', code: error && error.code || 'read-failed' };
                    if (typeof renderCourses === 'function') renderCourses();
                }, null, 15000);
            };
            window.ysrRetryCoursesCloud();

            // اشتراكات الطالب الحالي
            onValueWithTimeout(ref(rtdb, `yousry_enrollments/${myDeviceId}`), (snap) => {
                const prev = window.myEnrollments || {};
                window.myEnrollments = snap.val() || {};
                const gained = Object.keys(window.myEnrollments).filter(k => !prev[k]);
                if (gained.length && window.__enrollmentsReady) {
                    showToast('🎉 تم تفعيل اشتراكك في الكورس! ادخل واستمتع بالمحاضرات', '🔓');
                    const m = document.getElementById('redeem-modal');
                    if (m) m.classList.add('hidden');
                }
                window.__enrollmentsReady = true;
                try {
                    const ex = Object.keys(window.myEnrollments || {}).filter(k => {
                        const e = window.myEnrollments[k] || {};
                        if (!e.expiresAt || Number(e.expiresAt) > Date.now()) return false;
                        try { return !localStorage.getItem('ysr_exp_notice_' + k + '_' + (e.code || '')); } catch (err) { return true; }
                    });
                    if (ex.length) {
                        const e0 = window.myEnrollments[ex[0]] || {};
                        const c0 = (appState.courses || []).find(c => String(c.id) === String(ex[0])) || {};
                        showToast(`⏳ اشتراكك في كورس «${e0.courseTitle || c0.title || 'الكورس'}» خلص — كلّم المشرف للتجديد`, '⏳');
                        ex.forEach(k => { try { localStorage.setItem('ysr_exp_notice_' + k + '_' + ((window.myEnrollments[k] || {}).code || ''), '1'); } catch (err) {} });
                    }
                } catch (e) {}
                if (typeof renderCourses === 'function') renderCourses();
            });
        }

        window.syncCourseMetaToCloud = async function(courseObj) {
            if (!rtdb || !isCloudConnected) return;
            try {
                // نرفع البيانات الوصفية والروابط والأسئلة (دون ملفات الفيديو الضخمة لتجنب حد حجم Realtime DB)
                const cleanCourse = {
                    ...courseObj,
                    coverImage: (courseObj.coverImage && courseObj.coverImage.length < 250000) ? courseObj.coverImage : ''
                };
                await set(ref(rtdb, `yousry_platform_courses/${courseObj.id}`), cleanCourse);
            } catch (e) {}
        };

        async function initRealtimeDatabase() {
            initEmojiGrid();
            const statusBadge = document.getElementById('cloud-conn-status');
            const roomInp = document.getElementById('room-code-input');
            if (roomInp) roomInp.value = displayRoomCode;

            try {
                const app = initializeApp(firebaseConfig);
                rtdb = getDatabase(app);
                // -------- الحسابات: Firebase Auth + RTDB --------
                try {
                    const fbAuth = getAuth(app);
                    /* كل رسايل وصفحات فايربيس تطلع بالعربي */
                    try { fbAuth.languageCode = 'ar'; } catch (e) {}
                    setPersistence(fbAuth, browserLocalPersistence).catch(function () {});
                    window.__ysrApi = {
                        auth: fbAuth, db: rtdb,
                        createUserWithEmailAndPassword: createUserWithEmailAndPassword,
                        signInWithEmailAndPassword: signInWithEmailAndPassword,
                        signOut: signOut, onAuthStateChanged: onAuthStateChanged,
                        sendPasswordResetEmail: sendPasswordResetEmail,
                        ref: ref, set: set, update: update, get: get, onValue: onValueWithTimeout,
                        push: push, remove: remove,
                        storageUpload: async function (file, path, onProgress) {
                            const st = getStorage(app);
                            const r = storageRef(st, path);
                            const task = uploadBytesResumable(r, file, {
                                contentType: file.type || 'application/octet-stream',
                                cacheControl: 'public,max-age=31536000'
                            });
                            return await new Promise(function (resolve, reject) {
                                task.on('state_changed',
                                    function (snap) {
                                        try {
                                            if (onProgress && snap.totalBytes) onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
                                        } catch (e) {}
                                    },
                                    function (err) { reject(err); },
                                    async function () {
                                        try { resolve(await getDownloadURL(task.snapshot.ref)); } catch (e) { reject(e); }
                                    });
                            });
                        }
                    };
                    onAuthStateChanged(fbAuth, function (u) {
                        try { window.dispatchEvent(new CustomEvent('ysr-auth', { detail: { uid: u ? u.uid : null } })); } catch (e) {}
                        try {
                            if (u && u.uid && typeof currentUser !== 'undefined' && currentUser && currentUser.name
                                && typeof window.__ysrSetDeviceId === 'function') {
                                window.__ysrSetDeviceId(u.uid);
                            }
                        } catch (e) {}
                    });
                } catch (e) { console.warn('auth init', e); }


                const connectedRef = ref(rtdb, '.info/connected');
                onValueWithTimeout(connectedRef, (snap) => {
                    if (snap.val() === true) {
                        isCloudConnected = true;
                        if (statusBadge) {
                            statusBadge.textContent = 'متصل بالسيرفر السحابي 🟢';
                            statusBadge.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-brand-500/15 text-brand-500 border border-brand-500/30';
                        }
                        subscribeToRoomCloud();
                        subscribeToGlobalDevicesAndCoursesCloud();
                        if (currentUser) window.registerCurrentDeviceInCloud(currentUser);
                        if (window.currentUser && window.ysrSubscribeActivityCloud) window.ysrSubscribeActivityCloud();
                    } else {
                        isCloudConnected = false;
                        if (statusBadge) {
                            statusBadge.textContent = 'جاري إعادة الاتصال... 🟡';
                            statusBadge.className = 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30';
                        }
                    }
                });

                setInterval(() => {
                    window.syncMyPresenceToCloud();
                }, 15000);
            } catch (err) {
                if (statusBadge) statusBadge.textContent = 'وضع محلي 🟠';
                renderRoomMembersAndLeaderboard();
                window.refreshDevicesViewUI();
            }
        }

        // =====================================================================
        // v2: إدارة الأجهزة المطورة + أكواد الاشتراك + مسح الكورسات من عند الكل
        // =====================================================================
        window.myEnrollments = window.myEnrollments || {};
        window.allEnrollments = {};
        window.allCodes = {};
        window.__deletedCourseIds = window.__deletedCourseIds || new Set();
        window.__devFilter = 'all';
        const ADMIN_WA = '201152633486';

        function v2Toast(msg, icon) { try { showToast(msg, icon || '✨'); } catch (e) { alert(msg); } }
        function v2Cloud() {
            if (!rtdb || !isCloudConnected) { v2Toast('محتاج اتصال بالسيرفر السحابي الأول 🟡', '⚠️'); return false; }
            return true;
        }
        function fmtDT(t) {
            return t ? new Date(t).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
        }

        // ---------- قفل الكورسات المدفوعة ----------
        window.isCourseUnlocked = function (c) {
            if (!c) return false;
            if (false) return true;
            if (c.priceType !== 'paid') return true;
            return !!(window.myEnrollments && window.myEnrollments[c.id]);
        };

        const __origOpenCourse = window.openCourseDetailView;
        window.openCourseDetailView = function (id) {
            const c = (appState.courses || []).find(x => x.id === id);
            if (c && !window.isCourseUnlocked(c)) { window.openRedeemModal(id); return; }
            return __origOpenCourse(id);
        };

        // ---------- مسح الكورسات من عند الجميع ----------
        window.deleteCourse = async function (courseId) {
            if (!false) return;
            if (!confirm('متأكد إنك عايز تمسح الكورس ده؟ هيتمسح من عند كل الطلاب.')) return;
            window.__deletedCourseIds.add(String(courseId));
            appState.courses = (appState.courses || []).filter(c => c.id !== courseId);
            saveState();
            renderCourses();
            if (rtdb && isCloudConnected) {
                try { await remove(ref(rtdb, `yousry_platform_courses/${courseId}`)); }
                catch (e) { v2Toast('اتمسح عندك بس — اتأكد من الاتصال بالسيرفر وجرّب تاني', '⚠️'); return; }
            }
            v2Toast('تم مسح الكورس من عند الجميع 🗑️', '🗑️');
        };
        // ---------- نافذة الطالب: اشتراك بكود ----------
        function ensureV2Modals() {
            if (document.getElementById('redeem-modal')) return;
            document.body.insertAdjacentHTML('beforeend', `
            <div id="redeem-modal" class="hidden fixed inset-0 z-[130] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
                <div class="bg-white dark:bg-midnight-900 border-2 border-amber-400/50 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl my-auto">
                    <div class="px-5 py-4 bg-gradient-to-l from-amber-500 to-amber-400 text-midnight-950 flex items-center justify-between">
                        <div class="flex items-center gap-2.5"><span class="text-2xl">🔑</span>
                            <div><h3 class="text-base font-black">الاشتراك في الكورس</h3><p id="redeem-course-title" class="text-[11px] font-bold opacity-80"></p></div>
                        </div>
                        <button onclick="closeRedeemModal()" class="w-8 h-8 rounded-full bg-black/15 hover:bg-rose-500 hover:text-white text-xs font-black cursor-pointer">✕</button>
                    </div>
                    <div class="p-5 space-y-4 text-xs sm:text-sm">
                        <div class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1">
                            <p class="font-black">سعر الكورس: <span id="redeem-price" class="text-amber-500"></span></p>
                            <p class="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">1) كلّم المشرف واتساب وادفع. 2) هيبعتلك كود من 8 أرقام. 3) اكتب الكود هنا، والمشرف يفعّل اشتراكك.</p>
                        </div>
                        <a id="redeem-wa-link" href="#" target="_blank" rel="noopener" class="flex items-center justify-center gap-2 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow transition">💬 كلّم المشرف على واتساب</a>
                        <div class="space-y-2">
                            <label class="text-xs font-black">كود الاشتراك (8 أرقام)</label>
                            <input id="redeem-code-input" type="text" inputmode="numeric" maxlength="8" dir="ltr" placeholder="12345678" class="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-center text-xl tracking-[.4em] font-en font-black focus:outline-none focus:border-amber-400">
                            <button onclick="submitRedeemCode()" class="w-full py-3 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white font-black shadow transition cursor-pointer">إرسال الكود للتفعيل ✅</button>
                        </div>
                        <div id="redeem-status" class="hidden p-3 rounded-2xl text-xs font-black text-center"></div>
                    </div>
                </div>
            </div>
            `);
        }

        let redeemCourseId = null;
        window.openRedeemModal = function (courseId) {
            ensureV2Modals();
            const c = (appState.courses || []).find(x => x.id === courseId);
            if (!c) return;
            if (!currentUser) { v2Toast('سجّل دخولك الأول عشان تشترك 🔐', '🔐'); return; }
            redeemCourseId = courseId;
            document.getElementById('redeem-course-title').textContent = c.title;
            document.getElementById('redeem-price').textContent = `${c.priceAmount || 0} جنيه`;
            const msg = `أهلاً، عايز أشترك في كورس "${c.title}" (${c.priceAmount || 0} جنيه). اسمي: ${currentUser.name}`;
            document.getElementById('redeem-wa-link').href = `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(msg)}`;
            document.getElementById('redeem-code-input').value = '';
            const st = document.getElementById('redeem-status');
            st.className = 'hidden';
            document.getElementById('redeem-modal').classList.remove('hidden');
        };
        window.closeRedeemModal = function () {
            const m = document.getElementById('redeem-modal');
            if (m) m.classList.add('hidden');
        };

        function redeemMsg(text, kind) {
            const st = document.getElementById('redeem-status');
            const colors = { ok: 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30', err: 'bg-rose-500/15 text-rose-500 border border-rose-500/30', wait: 'bg-amber-500/15 text-amber-500 border border-amber-500/30' };
            st.className = `p-3 rounded-2xl text-xs font-black text-center ${colors[kind] || colors.err}`;
            st.textContent = text;
        }

        window.submitRedeemCode = async function () {
            if (!currentUser) { redeemMsg('سجّل دخولك الأول 🔐', 'err'); return; }
            const code = (document.getElementById('redeem-code-input').value || '').replace(/\D/g, '');
            if (code.length !== 8) { redeemMsg('الكود لازم يكون 8 أرقام بالظبط', 'err'); return; }
            if (!v2Cloud()) { redeemMsg('محتاج اتصال بالسيرفر — جرّب بعد ثواني', 'err'); return; }
            const codeRef = ref(rtdb, `yousry_codes/${code}`);
            let data = null;
            try { data = await new Promise((res, rej) => onValueWithTimeout(codeRef, s => res(s.val()), rej, { onlyOnce: true })); }
            catch (e) { redeemMsg('حصلت مشكلة في الاتصال، جرّب تاني', 'err'); return; }
            if (!data) { redeemMsg('الكود ده غلط ❌ اتأكد منه', 'err'); return; }
            if (String(data.courseId) !== String(redeemCourseId)) { redeemMsg('الكود ده لكورس تاني ❌', 'err'); return; }
            if (data.status === 'active') { redeemMsg('الكود ده اتستخدم قبل كده ❌', 'err'); return; }
            if (data.status === 'rejected' || data.status === 'revoked') { redeemMsg('الكود ده اتلغى — كلّم المشرف ❌', 'err'); return; }
            if (data.status === 'pending' && data.requestedBy && data.requestedBy.deviceId !== myDeviceId) { redeemMsg('الكود ده مستخدم من حد تاني ❌', 'err'); return; }
            try {
                await update(codeRef, { status: 'pending', requestedBy: { deviceId: myDeviceId, name: currentUser.name || '', at: Date.now() } });
                redeemMsg('تم إرسال الكود ✅ — في انتظار تفعيل المشرف، وهيفتحلك الكورس تلقائياً أول ما يفعّله', 'wait');
                try { if (window.ysrActivityNotify) window.ysrActivityNotify('redeem', ''); } catch (e) {}
            } catch (e) { redeemMsg('حصلت مشكلة وإحنا بنرسل الكود، جرّب تاني', 'err'); }
        };

        // ---------- لوحة المشرف: توليد وتفعيل الأكواد ----------
        // ---------- إدارة الأجهزة: حظر / مسح بدقة ----------
        window.toggleBlockDevice = async function (id, shouldBlock) {
            if (!false) { v2Toast('التحكم بالأجهزة للمشرفين فقط 🔒', '⚠️'); return; }
            if (id === myDeviceId) { v2Toast('لا يمكنك حظر جهازك الحالي!', '⚠️'); return; }
            const d = latestDevicesMap[id] || {};
            if (d.isAdminDevice) { v2Toast('شيل صلاحية الإشراف الأول وبعدين احظره', '⚠️'); return; }
            if (shouldBlock && !confirm(`تحظر "${d.studentName || id}"؟ مش هيقدر يدخل المنصة.`)) return;
            try {
                if (latestDevicesMap[id]) {
                    latestDevicesMap[id].blocked = shouldBlock;
                    window.refreshDevicesViewUI();
                }
                if (rtdb) await update(ref(rtdb, `yousry_platform_devices/${id}`), { blocked: shouldBlock });
                v2Toast(shouldBlock ? `تم حظر ${d.studentName || id} ⛔` : `تم فك الحظر عن ${d.studentName || id} ✅`, shouldBlock ? '⛔' : '✅');
            } catch (e) { v2Toast('حصلت مشكلة في الاتصال، جرّب تاني', '⚠️'); }
        };

        window.deleteDeviceRecord = async function (id) {
            if (!false) { v2Toast('مسح الأجهزة للمشرفين فقط 🔒', '⚠️'); return; }
            if (id === myDeviceId) { v2Toast('لا يمكنك مسح جهازك الحالي!', '⚠️'); return; }
            const d = latestDevicesMap[id] || {};
            const adminWarn = d.isAdminDevice ? '\n\n⚠️ ده جهاز مشرف — هيتشال الإشراف ويتقفل نهائي.' : '';
            if (!confirm(`تمسح "${d.studentName || id}" من المنصة؟${adminWarn}`)) return;
            try {
                delete latestDevicesMap[id];
                window.refreshDevicesViewUI();
                if (rtdb) {
                    await set(ref(rtdb, `yousry_deleted_devices/${id}`), Date.now());
                    await remove(ref(rtdb, `yousry_platform_devices/${id}`));
                    await remove(ref(rtdb, `yousry_promoted_admins/${id}`));
                }
                try {
                    const pr = JSON.parse(localStorage.getItem('yousry_promoted_admins_v1') || '[]').filter(function (x) { return x !== id; });
                    localStorage.setItem('yousry_promoted_admins_v1', JSON.stringify(pr));
                } catch (e) {}
                v2Toast(`تم مسح ${d.studentName || id} من السجل 🗑️`, '🗑️');
            } catch (e) { v2Toast('حصلت مشكلة في الاتصال، جرّب تاني', '⚠️'); }
        };

        const __origDevModal = window.openDeviceAnalyticsModal;
        window.openDeviceAnalyticsModal = function (id) {
            __origDevModal(id);
            const dev = latestDevicesMap[id];
            const box = document.getElementById('dev-modal-content');
            if (!dev || !box) return;
            const sub = getStudentSubscriptionSummary(id);
            const paidHtml = sub.paidEnrolled.length
                ? sub.paidEnrolled.map(p => `<span class="inline-block px-2 py-0.5 rounded-lg bg-amber-400/20 text-amber-500 font-black ml-1 mb-1">💎 ${escapeHTML(p.title)} (كود: ${escapeHTML(p.code)}${p.at ? ' • ' + escapeHTML(p.at) : ''})</span>`).join('')
                : '<span class="text-slate-400">لا يوجد اشتراك مدفوع</span>';
            const freeHtml = sub.freeCourses.length
                ? sub.freeCourses.map(c => `<span class="inline-block px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-500 font-bold ml-1 mb-1">🎁 ${escapeHTML(c.title)}</span>`).join('')
                : '<span class="text-slate-400">لا توجد كورسات مجانية حالياً</span>';
            box.insertAdjacentHTML('afterbegin', `
                <div class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-2">
                    <p class="font-black text-amber-500">🎟️ حالة الاشتراك والكورسات (المجانية والمدفوعة):</p>
                    <div><span class="font-black text-[11px] block mb-1">💎 الكورسات المدفوعة المفعّلة:</span>${paidHtml}</div>
                    <div><span class="font-black text-[11px] block mb-1">🎁 الكورسات المجانية المتاحة له:</span>${freeHtml}</div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-amber-500/20">📛 الاسم المسجل: <strong>${escapeHTML(dev.studentName || '—')}</strong> • 📧 <span dir="ltr" class="font-en">${escapeHTML(dev.email || '—')}</span> • 📱 <strong>${escapeHTML(dev.deviceInfo || '—')}</strong></p>
                </div>`);
        };

        // ---------- واجهة إدارة الأجهزة الجديدة (مشرفين + طلاب + بحث + فلاتر) ----------
        window.refreshDevicesViewUI = function () {
            const stuBox = document.getElementById('devices-list-container');
            const supBox = document.getElementById('supervisors-list-container');
            if (!stuBox) return;
            const amIAdmin = false;
            const q = ((document.getElementById('dev-search') || {}).value || '').trim().toLowerCase();
            const match = d => !q || [d.studentName, d.email, d.deviceId].some(v => (v || '').toLowerCase().includes(q));
            const all = Object.values(latestDevicesMap || {}).filter(d => d && d.deviceId);
            const isOn = d => (Date.now() - (d.lastSeen || 0)) < 60000 && d.isOnlineNow !== false;
            const sups = all.filter(d => d.isAdminDevice);
            const studs = all.filter(d => !d.isAdminDevice);
            const f = window.__devFilter;
            const shown = studs.filter(match).filter(d => f === 'online' ? isOn(d) : f === 'blocked' ? d.blocked : true)
                .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));

            const pending = Object.values(window.allCodes || {}).filter(c => c && c.status === 'pending').length;
            const stats = document.getElementById('dev-stats');
            if (stats) stats.innerHTML = [
                ['👥', studs.length, 'طالب مسجل', 'text-brand-500'],
                ['🟢', all.filter(isOn).length, 'متصل الآن', 'text-emerald-500'],
                ['⛔', studs.filter(d => d.blocked).length, 'محظور', 'text-rose-500'],
                ['🎟️', pending, 'طلب تفعيل', 'text-amber-500']
            ].map(s => `<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-center"><span class="text-lg">${s[0]}</span><span class="block text-xl font-black ${s[3]}">${s[1]}</span><span class="text-[11px] font-bold text-slate-400">${s[2]}</span></div>`).join('');

            const insBox = document.getElementById('admin-insights-box');
            if (insBox) { if (amIAdmin) insBox.classList.remove('hidden'); else insBox.classList.add('hidden'); }
            try { if (amIAdmin && window.ysrEnforceSingleAdmin) window.ysrEnforceSingleAdmin(); } catch (e) {}
            const sb = document.getElementById('supervisors-count-badge'); if (sb) sb.textContent = `${sups.length} جهاز مشرف`;
            const cb = document.getElementById('devices-count-badge'); if (cb) cb.textContent = `${shown.length} / ${studs.length} طالب`;
            ['all', 'online', 'blocked'].forEach(k => {
                const b = document.getElementById('dev-filter-' + k);
                if (b) b.className = `px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer transition ${f === k ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-midnight-800 text-slate-500 dark:text-slate-300'}`;
            });

            if (supBox) supBox.innerHTML = sups.filter(match).map(d => devCard(d, amIAdmin)).join('') || '<p class="text-xs text-slate-400 col-span-full text-center py-4">مفيش أجهزة مشرف مسجلة</p>';
            stuBox.innerHTML = shown.map(d => devCard(d, amIAdmin)).join('') || '<div class="col-span-full text-slate-400">' + (window.ysrEmptyHTML ? window.ysrEmptyHTML('📱', 'مفيش طلاب مطابقين', 'جرّب تبحث باسم تاني، أو استنى أول طالب يدخل المنصة.') : 'لا يوجد طلاب مطابقين') + '</div>';
        };


        // =====================================================================
        // v3: تعديل الكورسات + مسح الدروس + إضافة درس لكورس + أرقام فودافون كاش وواتساب
        // =====================================================================
        const PAYMENT_WALLET_NUMBERS = ['01107587117'];
        const SUPPORT_WA_NUMBER = '201152633486';
        let editingCourseId = null;

        // تحديث نافذة الاشتراك بكود لتشمل أرقام فودافون كاش + زر تواصل واتساب مباشر
        const __v2OpenRedeemModal = window.openRedeemModal;
        window.openRedeemModal = function (courseId) {
            __v2OpenRedeemModal(courseId);
            const modal = document.getElementById('redeem-modal');
            if (!modal) return;
            const c = (appState.courses || []).find(x => x.id === courseId);
            const waLink = document.getElementById('redeem-wa-link');
            if (waLink) {
                const msg = c
                    ? `أهلاً، عايز أشترك في كورس "${c.title}" (${c.priceAmount || 0} جنيه) وحوّلت على فودافون كاش. اسمي: ${currentUser ? currentUser.name : ''}`
                    : 'أهلاً، عايز كود تفعيل اشتراك الكورس';
                waLink.href = `https://wa.me/${SUPPORT_WA_NUMBER}?text=${encodeURIComponent(msg)}`;
                waLink.innerHTML = '💬 تواصل واتساب مباشر';
            }
            if (!document.getElementById('redeem-vodafone-box')) {
                const infoCard = modal.querySelector('.bg-amber-500\\/10');
                if (infoCard) {
                    infoCard.insertAdjacentHTML('afterend', `
                        <div id="redeem-vodafone-box" class="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2">
                            <p class="text-xs font-black text-rose-500 flex items-center gap-1.5"><span>📲</span><span>حول قيمة الكورس فودافون كاش على أي رقم من دول:</span></p>
                            <div class="grid grid-cols-1 gap-1.5">
                                ${PAYMENT_WALLET_NUMBERS.map(num => `
                                    <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-midnight-850 border border-slate-200 dark:border-slate-700">
                                        <span class="font-en font-black text-sm tracking-wider text-slate-800 dark:text-white" dir="ltr">${num}</span>
                                        <button type="button" onclick="copyCode('${num}')" class="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-500 hover:text-white text-[11px] font-black transition cursor-pointer">📋 نسخ الرقم</button>
                                    </div>
                                `).join('')}
                            </div>
                            <p class="text-[11px] text-slate-500 dark:text-slate-400 font-bold">بعد التحويل ابعت صورة التحويل على واتساب <strong class="font-en text-emerald-500" dir="ltr">01107587117</strong> وهيوصلك كود التفعيل فوراً ⚡</p>
                        </div>
                    `);
                }
            }
        };

        // تحديث الكورس في السحابة ومحلياً مع مزامنة فورية للجميع
        async function persistCourseChanges(course) {
            if (!course) return;
            saveState();
            if (rtdb && isCloudConnected && typeof window.syncCourseMetaToCloud === 'function') {
                await window.syncCourseMetaToCloud(course);
            }
            if (typeof renderCourses === 'function') renderCourses();
            if (typeof activeCourseId !== 'undefined' && activeCourseId === course.id && typeof __origOpenCourse === 'function') {
                __origOpenCourse(course.id);
            }
        }

        // مسح محاضرة / درس محدد من داخل كورس (للمشرف فقط — يتمسح من عند الجميع)
        window.deleteLessonFromCourse = async function (courseId, lessonId) {
            if (!false) { v2Toast('مسح الدروس مخصص للمشرفين فقط 🔒', '⚠️'); return; }
            const course = (appState.courses || []).find(c => String(c.id) === String(courseId));
            if (!course) return;
            const les = (course.lessons || []).find(l => String(l.id) === String(lessonId));
            if (!confirm(`متأكد إنك عايز تمسح محاضرة "${les ? les.title : ''}" من الكورس؟ هتتمسح من عند كل الطلاب.`)) return;
            course.lessons = (course.lessons || []).filter(l => String(l.id) !== String(lessonId));
            if (typeof activeLessonId !== 'undefined' && String(activeLessonId) === String(lessonId)) {
                activeLessonId = null;
                const ws = document.getElementById('active-lesson-workspace');
                if (ws) ws.classList.add('hidden');
            }
            await persistCourseChanges(course);
            v2Toast('تم مسح المحاضرة من الكورس عند الجميع 🗑️', '🗑️');
        };

        // إعادة رسم قائمة الكورسات بإضافة زر "✏️ تعديل الكورس" للمشرف على كل كارت
        const __prevRenderCourses = window.renderCourses;
        window.renderCourses = function () {
            __prevRenderCourses();
            if (!false) return;
            const grid = document.getElementById('courses-grid');
            if (!grid) return;
            grid.querySelectorAll('button[onclick^="deleteCourse("]').forEach(delBtn => {
                const m = (delBtn.getAttribute('onclick') || '').match(/deleteCourse\((\d+)\)/);
                if (!m) return;
                const cid = m[1];
                if (delBtn.parentElement && delBtn.parentElement.querySelector('.edit-course-card-btn')) return;
                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.title = 'تعديل الكورس وإضافة أو مسح محاضرات';
                editBtn.className = 'edit-course-card-btn absolute top-3 left-12 px-2.5 h-8 rounded-full bg-amber-400 hover:bg-amber-300 text-midnight-950 text-[11px] font-black flex items-center justify-center gap-1 shadow-lg cursor-pointer';
                editBtn.innerHTML = '✏️ تعديل';
                editBtn.onclick = (ev) => { ev.stopPropagation(); window.openEditCourseModal(Number(cid)); };
                delBtn.parentElement.appendChild(editBtn);
            });
        };

        // حقن أزرار (تعديل الكورس / + إضافة درس / مسح درس) جوه صفحة تفاصيل الكورس للمشرف
        const __prevRenderAccordion = window.renderCourseLessonsAccordion;
        window.renderCourseLessonsAccordion = function (course) {
            __prevRenderAccordion(course);
            const adminFlag = false;

            // شريط تحكم المشرف داخل صفحة الكورس الداخلية
            const noticeEl = document.getElementById('detail-drip-notice');
            if (noticeEl && noticeEl.parentElement) {
                let bar = document.getElementById('admin-course-detail-controls');
                if (!bar) {
                    bar = document.createElement('div');
                    bar.id = 'admin-course-detail-controls';
                    bar.className = 'flex items-center gap-2 flex-wrap';
                    noticeEl.parentElement.appendChild(bar);
                }
                if (adminFlag && course) {
                    bar.classList.remove('hidden');
                    bar.innerHTML = `
                        <button type="button" onclick="openEditCourseModal(${course.id})" class="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-midnight-950 text-xs font-black shadow cursor-pointer">✏️ تعديل بيانات الكورس</button>
                        <button type="button" onclick="openEditCourseModal(${course.id}, true)" class="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-black shadow cursor-pointer">+ إضافة محاضرة للكورس</button>
                        <button type="button" onclick="deleteCourse(${course.id});closeCourseDetailView()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow cursor-pointer">🗑️ مسح الكورس</button>
                    `;
                } else {
                    bar.classList.add('hidden');
                }
            }

            // إضافة زر مسح لكل محاضرة داخل الأكورديون للمشرف
            if (!adminFlag || !course) return;
            const container = document.getElementById('detail-lessons-accordion');
            if (!container) return;
            (course.lessons || []).forEach(les => {
                const body = document.getElementById(`acc-body-${les.id}`);
                if (!body || body.querySelector('.admin-del-lesson-btn')) return;
                const row = document.createElement('div');
                row.className = 'pt-2 mt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-2';
                row.innerHTML = `
                    <button type="button" onclick="openEditCourseModal(${course.id})" class="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-500 hover:text-midnight-950 text-[11px] font-black transition cursor-pointer">✏️ تعديل المحاضرة</button>
                    <button type="button" onclick="deleteLessonFromCourse(${course.id}, '${les.id}')" class="admin-del-lesson-btn px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-600 text-rose-500 hover:text-white text-[11px] font-black transition cursor-pointer">🗑️ مسح المحاضرة</button>
                `;
                body.appendChild(row);
            });
        };

        // نافذة تعديل الكورس الشاملة (تعديل الاسم/الوصف/السعر/الغلاف + تعديل أو مسح أي محاضرة + إضافة محاضرات جديدة)
        function ensureEditCourseModal() {
            if (document.getElementById('edit-course-modal')) return;
            document.body.insertAdjacentHTML('beforeend', `
            <div id="edit-course-modal" class="hidden fixed inset-0 z-[135] bg-black/85 backdrop-blur-md flex items-start justify-center p-4 overflow-y-auto">
                <div class="bg-white dark:bg-midnight-900 border-2 border-amber-400/50 rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl my-6">
                    <div class="px-5 py-4 bg-gradient-to-l from-amber-500 to-amber-400 text-midnight-950 flex items-center justify-between">
                        <div class="flex items-center gap-2.5">
                            <span class="text-2xl">✏️</span>
                            <div>
                                <h3 class="text-base sm:text-lg font-black">تعديل الكورس وإدارة محاضراته</h3>
                                <p class="text-[11px] font-bold opacity-85">عدّل بيانات الكورس أو احذف وأضف محاضرات — التحديث بيظهر فوراً عند كل الطلاب</p>
                            </div>
                        </div>
                        <button type="button" onclick="closeEditCourseModal()" class="w-8 h-8 rounded-full bg-black/15 hover:bg-rose-600 hover:text-white text-xs font-black cursor-pointer">✕</button>
                    </div>

                    <form onsubmit="saveEditedCourse(event)" class="p-5 sm:p-6 space-y-5">
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                            <div class="lg:col-span-5">
                                <label class="block text-xs font-black mb-1">اسم الكورس *</label>
                                <input type="text" id="ec-title" required class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold">
                            </div>
                            <div class="lg:col-span-3">
                                <label class="block text-xs font-black mb-1">اسم المدرس *</label>
                                <input type="text" id="ec-instructor" required class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold">
                            </div>
                            <div class="lg:col-span-2">
                                <label class="block text-xs font-black mb-1">نوع الاشتراك</label>
                                <select id="ec-price-type" onchange="document.getElementById('ec-price-box').classList.toggle('hidden', this.value !== 'paid')" class="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-xs font-black">
                                    <option value="free">🎁 مجاني</option>
                                    <option value="paid">💎 مدفوع</option>
                                </select>
                            </div>
                            <div id="ec-price-box" class="hidden lg:col-span-2">
                                <label class="block text-xs font-black mb-1">السعر (جنيه)</label>
                                <input type="number" id="ec-price-amount" min="1" class="w-full px-3 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-xs sm:text-sm font-black">
                            </div>
                            <div class="sm:col-span-2 lg:col-span-7">
                                <label class="block text-xs font-black mb-1">وصف الكورس</label>
                                <input type="text" id="ec-desc" class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            </div>
                            <div class="sm:col-span-2 lg:col-span-5">
                                <label class="block text-xs font-black mb-1">🖼️ تغيير صورة الغلاف (اختياري)</label>
                                <input type="file" id="ec-cover-image" accept="image/*" class="w-full px-3 py-2 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-dashed border-amber-500/50 text-xs font-bold">
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                            <label class="flex items-center gap-2 font-black text-brand-500 cursor-pointer">
                                <input type="checkbox" id="ec-drip-enabled" class="w-4 h-4 accent-emerald-600">
                                <span>🔒 قفل الدروس المتسلسل (Drip)</span>
                            </label>
                            <div class="flex items-center gap-1.5">
                                <span>درجة النجاح:</span>
                                <input type="number" id="ec-pass-score" min="10" max="100" value="70" class="w-16 px-2 py-1 rounded-xl bg-white dark:bg-midnight-900 border border-slate-300 dark:border-slate-700 text-center font-black">
                                <span>%</span>
                            </div>
                        </div>

                        <!-- المحاضرات الحالية القابلة للتعديل أو المسح -->
                        <div class="space-y-2.5">
                            <div class="flex items-center justify-between">
                                <h4 class="text-sm font-black text-amber-500">📚 محاضرات الكورس الحالية (عدّل أو امسح أي محاضرة)</h4>
                                <button type="button" onclick="addLessonRowToEditor()" class="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-black cursor-pointer">+ إضافة محاضرة جديدة</button>
                            </div>
                            <div id="ec-lessons-list" class="space-y-3 max-h-[45vh] overflow-y-auto pr-1"></div>
                        </div>

                        <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <button type="button" onclick="closeEditCourseModal()" class="px-5 py-2.5 rounded-2xl bg-slate-200 dark:bg-midnight-800 text-xs font-black cursor-pointer">إلغاء</button>
                            <button type="submit" class="px-7 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black shadow-xl cursor-pointer">💾 حفظ التعديلات ونشرها للجميع</button>
                        </div>
                    </form>
                </div>
            </div>`);
        }

        function createEditorLessonCard(les, idx) {
            const isYt = (les.videoSourceType || 'youtube') === 'youtube';
            const card = document.createElement('div');
            card.className = 'ec-lesson-row p-3.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-2.5';
            card.dataset.lessonId = les.id || ('les_' + Date.now() + '_' + idx);
            card.dataset.existingVideoBlob = les.videoBlobKey || '';
            card.dataset.existingVideoSize = les.videoSize || '';
            card.dataset.existingPdfBlob = les.pdfBlobKey || '';
            card.dataset.existingPdfName = les.pdfName || '';
            card.dataset.existingPdfSize = les.pdfSize || '';
            card._existingQuiz = les.quiz || null;

            card.innerHTML = `
                <div class="flex items-center justify-between">
                    <span class="text-xs font-black text-brand-500">🎬 محاضرة #${idx + 1} ${les.pdfName ? `• 📕 ${escapeHTML(les.pdfName)}` : ''} ${les.quiz ? `• 📝 ${les.quiz.questions.length} أسئلة` : ''}</span>
                    <button type="button" onclick="this.closest('.ec-lesson-row').remove()" class="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-600 text-rose-500 hover:text-white text-[11px] font-black cursor-pointer">🗑️ مسح المحاضرة</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input type="text" class="ecl-week sm:col-span-4 px-3 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-bold" value="${escapeHTML(les.weekLabel || `الأسبوع ${idx + 1}`)}" placeholder="الأسبوع / الوحدة">
                    <input type="text" required class="ecl-title sm:col-span-8 px-3 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-bold" value="${escapeHTML(les.title || '')}" placeholder="عنوان المحاضرة *">
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <select onchange="const p=this.closest('.ec-lesson-row');const y=this.value==='youtube';p.querySelector('.ecl-up').classList.toggle('hidden',y);p.querySelector('.ecl-yt').classList.toggle('hidden',!y);" class="ecl-vid-type sm:col-span-3 px-2.5 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-black">
                        <option value="youtube" ${isYt ? 'selected' : ''}>▶️ رابط يوتيوب</option>
                        <option value="upload" ${!isYt ? 'selected' : ''}>🎬 رفع فيديو جديد</option>
                    </select>
                    <div class="ecl-yt ${isYt ? '' : 'hidden'} sm:col-span-5">
                        <input type="url" dir="ltr" class="ecl-yt-url w-full px-3 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-left" value="${escapeHTML(les.youtubeUrl || '')}" placeholder="https://www.youtube.com/watch?v=...">
                    </div>
                    <div class="ecl-up ${!isYt ? '' : 'hidden'} sm:col-span-5">
                        <input type="file" accept="video/*" class="ecl-vid-file w-full text-[11px] font-bold">
                    </div>
                    <div class="sm:col-span-4">
                        <input type="file" accept=".pdf,application/pdf" class="ecl-pdf-file w-full text-[11px] font-bold" title="استبدال أو إرفاق ملزمة PDF">
                    </div>
                </div>
            `;
            return card;
        }

        window.addLessonRowToEditor = function () {
            const box = document.getElementById('ec-lessons-list');
            if (!box) return;
            const idx = box.querySelectorAll('.ec-lesson-row').length;
            const card = createEditorLessonCard({ weekLabel: `الأسبوع ${idx + 1}`, title: '', videoSourceType: 'youtube', youtubeUrl: '' }, idx);
            box.appendChild(card);
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };

        window.openEditCourseModal = function (courseId, autoAddLesson = false) {
            if (!false) { v2Toast('تعديل الكورسات مخصص للمشرفين فقط 🔒', '⚠️'); return; }
            const course = (appState.courses || []).find(c => String(c.id) === String(courseId));
            if (!course) return;
            ensureEditCourseModal();
            editingCourseId = course.id;

            document.getElementById('ec-title').value = course.title || '';
            document.getElementById('ec-instructor').value = course.instructor || 'منظم';
            document.getElementById('ec-price-type').value = course.priceType || 'free';
            document.getElementById('ec-price-amount').value = course.priceAmount || '';
            document.getElementById('ec-price-box').classList.toggle('hidden', course.priceType !== 'paid');
            document.getElementById('ec-desc').value = course.desc || '';
            document.getElementById('ec-cover-image').value = '';
            document.getElementById('ec-drip-enabled').checked = !!course.dripEnabled;
            document.getElementById('ec-pass-score').value = course.passScore || 70;

            const listBox = document.getElementById('ec-lessons-list');
            listBox.innerHTML = '';
            (course.lessons || []).forEach((les, idx) => {
                listBox.appendChild(createEditorLessonCard(les, idx));
            });

            document.getElementById('edit-course-modal').classList.remove('hidden');
            if (autoAddLesson) window.addLessonRowToEditor();
        };

        window.closeEditCourseModal = function () {
            editingCourseId = null;
            const m = document.getElementById('edit-course-modal');
            if (m) m.classList.add('hidden');
        };

        window.saveEditedCourse = async function (e) {
            e.preventDefault();
            if (!false || editingCourseId === null) return;
            const course = (appState.courses || []).find(c => String(c.id) === String(editingCourseId));
            if (!course) return;

            v2Toast('جاري حفظ تعديلات الكورس ومزامنتها... ⏳', '⏳');
            course.title = document.getElementById('ec-title').value.trim();
            course.instructor = document.getElementById('ec-instructor').value.trim();
            course.priceType = document.getElementById('ec-price-type').value;
            course.priceAmount = course.priceType === 'paid' ? (parseFloat(document.getElementById('ec-price-amount').value) || 0) : 0;
            course.desc = document.getElementById('ec-desc').value.trim();
            course.dripEnabled = document.getElementById('ec-drip-enabled').checked;
            course.passScore = parseInt(document.getElementById('ec-pass-score').value, 10) || 70;

            const coverInp = document.getElementById('ec-cover-image');
            if (coverInp && coverInp.files && coverInp.files[0]) {
                course.coverImage = await compressCourseCover(coverInp.files[0]);
            }

            const rows = Array.from(document.querySelectorAll('#ec-lessons-list .ec-lesson-row'));
            const updatedLessons = [];
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const lesId = row.dataset.lessonId || ('les_' + Date.now() + '_' + i);
                const weekLabel = row.querySelector('.ecl-week').value.trim() || `الأسبوع ${i + 1}`;
                const title = row.querySelector('.ecl-title').value.trim();
                if (!title) continue;

                const __oldLes = ((course && course.lessons) || []).find(function (l) { return l && l.id === lesId; }) || {};
                const __ecStamp = 'c' + Date.now();
                const vidType = row.querySelector('.ecl-vid-type').value;
                let videoBlobKey = row.dataset.existingVideoBlob || '';
                let videoSize = row.dataset.existingVideoSize || '';
                let videoUrl = __oldLes.videoUrl || '';
                let youtubeUrl = '';

                if (vidType === 'upload') {
                    const f = row.querySelector('.ecl-vid-file').files[0];
                    if (f) {
                        videoSize = formatBytesSize(f.size);
                        const ext = (String(f.name).split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'mp4';
                        videoUrl = await ysrUploadToStore(f, 'courses/' + __ecStamp + '/' + lesId + '/video.' + ext, function (pct) {
                            showToast('بنرفع الفيديو للمخزن… ' + pct + '%', '⏳');
                        });
                        if (!videoUrl) {
                            videoBlobKey = `vid_${lesId}`;
                            await saveLargeMediaBlob(videoBlobKey, f);
                        }
                    }
                } else {
                    youtubeUrl = row.querySelector('.ecl-yt-url').value.trim();
                    videoBlobKey = '';
                    videoSize = '';
                    videoUrl = '';
                }

                let pdfBlobKey = row.dataset.existingPdfBlob || '';
                let pdfUrl = __oldLes.pdfUrl || '';
                let pdfName = row.dataset.existingPdfName || '';
                let pdfSize = row.dataset.existingPdfSize || '';
                const pf = row.querySelector('.ecl-pdf-file').files[0];
                if (pf) {
                    pdfName = pf.name;
                    pdfSize = formatBytesSize(pf.size);
                    const pext = (String(pf.name).split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
                    pdfUrl = await ysrUploadToStore(pf, 'courses/' + __ecStamp + '/' + lesId + '/file.' + pext, null);
                    if (!pdfUrl) {
                        pdfBlobKey = `pdf_${lesId}`;
                        await saveLargeMediaBlob(pdfBlobKey, pf);
                    }
                }

                updatedLessons.push({
                    id: lesId,
                    weekLabel,
                    title,
                    videoSourceType: (videoUrl ? 'storage' : vidType),
                    youtubeUrl,
                    videoUrl,
                    videoBlobKey,
                    videoSize,
                    pdfUrl,
                    pdfName,
                    pdfSize,
                    pdfBlobKey,
                    quiz: row._existingQuiz || null
                });
            }

            course.lessons = updatedLessons;
            await persistCourseChanges(course);
            window.closeEditCourseModal();
            v2Toast('تم حفظ تعديلات الكورس بنجاح وتحديثها عند جميع الطلاب ✅', '🎉');
        };

        initRealtimeDatabase();
