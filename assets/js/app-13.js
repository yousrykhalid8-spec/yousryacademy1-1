/* ===== مكالمات صوت وفيديو داخل غرفة الدردشة (WebRTC + إشارات على RTDB) ===== */
(function () {
    'use strict';
    var pc = null, localStream = null, callId = null, unsub = null, role = null;
    var remoteSet = false, addedIce = {}, ringTimer = null, callKind = 'audio', peerName = '', incomingUnsub = null;

    function api() { return window.__ysrApi || null; }
    function roomKey() {
        var raw = (localStorage.getItem('yousry_room_code_display') || 'Yousry2026').trim();
        return raw.replace(/[.#$\[\]\/]/g, '_') || 'Yousry2026';
    }
    function me() {
        try { return (typeof CURRENT_DEVICE_ID !== 'undefined' && CURRENT_DEVICE_ID) || localStorage.getItem('yousry_academy_device_id_v1') || 'dev'; }
        catch (e) { return 'dev'; }
    }
    function myName() {
        try { return (window.currentUser && currentUser.name) || localStorage.getItem('yousry_chat_active_name') || 'طالب'; }
        catch (e) { return 'طالب'; }
    }
    function el(id) { return document.getElementById(id); }
    function setStatus(t) { var e = el('ysr-call-status'); if (e) e.textContent = t; }
    function show() { var m = el('ysr-call-modal'); if (m) { m.classList.remove('hidden'); m.classList.add('flex'); } }
    function hide() { var m = el('ysr-call-modal'); if (m) { m.classList.add('hidden'); m.classList.remove('flex'); } }
    function toast(m, i) { try { showToast(m, i || '📞'); } catch (e) {} }
    function callPath() { return 'yousry_rooms/' + roomKey() + '/calls/' + callId; }

    /* ---------- تسجيل المكالمة في نشاط الطالب ---------- */
    var callLog = null;
    function callLogStart(dir, peer, kind, key, startedAt) {
        callLog = { dir: dir, peer: peer || '', kind: kind || 'audio', key: key || ('c' + Date.now()), startedAt: startedAt || Date.now(), acceptedAt: 0 };
    }
    function callLogMarkAccepted() { if (callLog && !callLog.acceptedAt) callLog.acceptedAt = Date.now(); }
    function callLogSave(state) {
        if (!callLog) return;
        var rec = callLog; callLog = null;
        var a = api(), uid = '';
        try {
            var u0 = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : window.currentUser;
            uid = (u0 && (u0.uid || u0.email)) || '';
        } catch (e) { uid = ''; }
        if (!a || !uid) return;
        var now = Date.now();
        var ringSec = Math.max(0, Math.round(((rec.acceptedAt || now) - rec.startedAt) / 1000));
        var talkSec = rec.acceptedAt ? Math.max(0, Math.round((now - rec.acceptedAt) / 1000)) : 0;
        try {
            a.set(a.ref(a.db, 'users/' + uid + '/activity/calls/' + String(rec.key || '').replace(/[.#$\[\]\/]/g, '_')), {
                dir: rec.dir, peer: String(rec.peer || '').slice(0, 80), kind: rec.kind,
                at: rec.startedAt, ringSec: ringSec, talkSec: talkSec,
                state: state || (rec.acceptedAt ? 'ended' : 'missed')
            });
            a.set(a.ref(a.db, 'users/' + uid + '/activity/lastSeen'), now);
        } catch (e) {}
    }

    function getMedia(kind) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return Promise.reject(new Error('no-media'));
        }
        return navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' });
    }

    function newPC() {
        pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
        if (localStream) localStream.getTracks().forEach(function (t) { try { pc.addTrack(t, localStream); } catch (e) {} });
        pc.ontrack = function (ev) {
            var v = el('ysr-call-remote');
            if (v && ev.streams && ev.streams[0]) {
                v.srcObject = ev.streams[0];
                var av = el('ysr-call-avatar'); if (av) av.classList.add('hidden');
            }
        };
        pc.onicecandidate = function (ev) { if (ev.candidate) pushIce(ev.candidate); };
        pc.onconnectionstatechange = function () {
            var st = pc.connectionState;
            if (st === 'connected') { setStatus('متصل ✅'); try { callLogMarkAccepted(); } catch (e) {} if (ringTimer) { clearTimeout(ringTimer); ringTimer = null; } }
            else if (st === 'failed') setStatus('الاتصال اتقطع — جرب تاني');
        };
    }

    function pushIce(c) {
        var a = api();
        if (!a || !callId) return;
        var mine = (role === 'caller') ? 'from' : 'to';
        var p = callPath() + '/ice/' + mine;
        try {
            a.get(a.ref(a.db, p)).then(function (snap) {
                var arr = (snap && snap.exists && snap.exists() && Array.isArray(snap.val())) ? snap.val() : [];
                arr.push(c.toJSON ? c.toJSON() : c);
                a.set(a.ref(a.db, p), arr);
            }).catch(function () {});
        } catch (e) {}
    }

    function watch() {
        var a = api();
        if (!a || !callId) return;
        try {
            unsub = a.onValue(a.ref(a.db, callPath()), function (snap) {
                var v = (snap && snap.exists && snap.exists()) ? snap.val() : null;
                if (!v) return;
                try { if (v.answeredBy && callLog && callLog.dir === 'out') callLog.peer = v.answeredBy; } catch (e) {}
                if (v.state === 'rejected') { setStatus('الطرف التاني رفض المكالمة'); setTimeout(function () { window.ysrCallEnd(false); }, 1400); return; }
                if (v.state === 'ended') { setStatus('المكالمة اتقفلت'); setTimeout(function () { window.ysrCallEnd(false); }, 1200); return; }
                if (role === 'caller' && v.answer && pc && !remoteSet) {
                    try {
                        pc.setRemoteDescription(new RTCSessionDescription(v.answer)).then(function () { remoteSet = true; setStatus('متصل ✅'); });
                    } catch (e) {}
                }
                var other = (role === 'caller') ? 'to' : 'from';
                var arr = (v.ice && v.ice[other]) || [];
                arr.forEach(function (c, i) {
                    var k = other + i;
                    if (addedIce[k] || !pc) return;
                    addedIce[k] = 1;
                    try { pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
                });
            });
        } catch (e) {}
    }

    function cleanup() {
        try { if (unsub) unsub(); } catch (e) {}
        unsub = null;
        try { if (pc) pc.close(); } catch (e) {}
        pc = null;
        try { if (localStream) localStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        localStream = null;
        if (ringTimer) { clearTimeout(ringTimer); ringTimer = null; }
        var lv = el('ysr-call-local'); if (lv) lv.srcObject = null;
        var rv = el('ysr-call-remote'); if (rv) rv.srcObject = null;
        var av = el('ysr-call-avatar'); if (av) av.classList.remove('hidden');
        var cam = el('ysr-call-cam'); if (cam) cam.classList.add('hidden');
        callId = null; role = null; remoteSet = false; addedIce = {};
        hide();
    }

    window.ysrCallStart = async function (kind) {
        if (callId) { toast('فيه مكالمة شغالة بالفعل', '📞'); return; }
        var a = api();
        if (!a) { toast('الاتصال بالسيرفر لسه بيجهز — استنى ثانية', '⚠️'); return; }
        callKind = kind === 'video' ? 'video' : 'audio';
        role = 'caller';
        try { localStream = await getMedia(callKind); }
        catch (e) {
            toast('محتاج إذن الكاميرا والمايك من المتصفح عشان المكالمة تشتغل', '🎤');
            return;
        }
        show();
        setStatus(callKind === 'video' ? 'بنرن بالفيديو…' : 'بنرن…');
        var title = el('ysr-call-title');
        if (title) title.textContent = (callKind === 'video' ? 'مكالمة فيديو' : 'مكالمة صوت') + ' — ' + roomKey();
        var peer = el('ysr-call-peer'); if (peer) peer.textContent = 'غرفة ' + roomKey();
        el('ysr-call-accept').classList.add('hidden');
        el('ysr-call-reject').classList.add('hidden');
        var cam = el('ysr-call-cam'); if (cam) cam.classList.toggle('hidden', callKind !== 'video');
        var lv = el('ysr-call-local');
        if (lv) { lv.srcObject = localStream; lv.classList.toggle('hidden', callKind !== 'video'); }
        newPC();
        var offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        callId = me() + '-' + Date.now();
        try {
            await a.set(a.ref(a.db, callPath()), {
                from: me(), fromName: myName(), kind: callKind, state: 'ringing',
                createdAt: Date.now(), offer: { type: offer.type, sdp: offer.sdp }
            });
        } catch (e) { toast('مش قادر أبدأ المكالمة — الشبكة', '⚠️'); cleanup(); return; }
        watch();
        try { callLogStart('out', roomKey(), callKind, callId, Date.now()); } catch (e) {}
        ringTimer = setTimeout(function () {
            if (pc && pc.connectionState !== 'connected') {
                setStatus('محدش رد — الطرف التاني مش موجود في الغرفة دلوقتي');
                toast('محدش رد على المكالمة — الطرف التاني مش موجود دلوقتي', '📵');
                window.ysrCallEnd(true);
            }
        }, 30000);
    };

    window.ysrCallIncoming = function (v, id) {
        if (callId || !v || !id) return;
        if (Date.now() - (v.createdAt || 0) > 60000) return;
        callId = id; role = 'callee'; callKind = v.kind || 'audio'; peerName = v.fromName || 'طالب';
        var title = el('ysr-call-title');
        if (title) title.textContent = (callKind === 'video' ? 'مكالمة فيديو' : 'مكالمة صوت') + ' من ' + peerName;
        var peer = el('ysr-call-peer'); if (peer) peer.textContent = peerName;
        el('ysr-call-accept').classList.remove('hidden');
        el('ysr-call-reject').classList.remove('hidden');
        var cam = el('ysr-call-cam'); if (cam) cam.classList.toggle('hidden', callKind !== 'video');
        setStatus('بيرن عليك…');
        try { callLogStart('in', peerName, callKind, callId, v.createdAt || Date.now()); } catch (e) {}
        show();
    };

    window.ysrCallAccept = async function () {
        var a = api();
        if (!a || !callId) return;
        try { localStream = await getMedia(callKind); }
        catch (e) { toast('محتاج إذن الكاميرا والمايك عشان تقبل المكالمة', '🎤'); window.ysrCallReject(); return; }
        var lv = el('ysr-call-local');
        if (lv) { lv.srcObject = localStream; lv.classList.toggle('hidden', callKind !== 'video'); }
        el('ysr-call-accept').classList.add('hidden');
        el('ysr-call-reject').classList.add('hidden');
        try {
            var snap = await a.get(a.ref(a.db, callPath()));
            var v = (snap && snap.exists && snap.exists()) ? snap.val() : null;
            if (!v || !v.offer) { toast('المكالمة اتقفلت', '📵'); cleanup(); return; }
            newPC();
            await pc.setRemoteDescription(new RTCSessionDescription(v.offer));
            var answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await a.update(a.ref(a.db, callPath()), { answer: { type: answer.type, sdp: answer.sdp }, state: 'accepted', answeredBy: myName() });
            watch();
            try { callLogMarkAccepted(); } catch (e) {}
            setStatus('متصل ✅');
        } catch (e) { toast('مش قادر أرد على المكالمة', '⚠️'); cleanup(); }
    };

    window.ysrCallReject = function () {
        var a = api();
        if (a && callId) { try { a.update(a.ref(a.db, callPath()), { state: 'rejected' }); } catch (e) {} }
        try { callLogSave('rejected'); } catch (e) {}
        cleanup();
    };

    window.ysrCallEnd = function (notify) {
        var a = api();
        if (a && callId && notify) { try { a.update(a.ref(a.db, callPath()), { state: 'ended', endedAt: Date.now() }); } catch (e) {} }
        try { callLogSave(callLog && callLog.acceptedAt ? 'ended' : 'missed'); } catch (e) {}
        cleanup();
    };

    window.ysrCallToggleMute = function () {
        if (!localStream) return;
        var t = localStream.getAudioTracks()[0];
        if (!t) return;
        t.enabled = !t.enabled;
        var b = el('ysr-call-mute');
        if (b) b.textContent = t.enabled ? '🎤 كتم' : '🔇 مكتوم';
    };
    window.ysrCallToggleCam = function () {
        if (!localStream) return;
        var t = localStream.getVideoTracks()[0];
        if (!t) return;
        t.enabled = !t.enabled;
        var b = el('ysr-call-cam');
        if (b) b.textContent = t.enabled ? '📷 قفل الكاميرا' : '📷 تشغيل الكاميرا';
    };

    function subscribeIncoming() {
        var a = api();
        if (!a || incomingUnsub) return;
        try {
            incomingUnsub = a.onValue(a.ref(a.db, 'yousry_rooms/' + roomKey() + '/calls'), function (snap) {
                var val = (snap && snap.exists && snap.exists()) ? snap.val() : null;
                if (!val) return;
                Object.keys(val).forEach(function (id) {
                    var c = val[id];
                    if (!c || c.from === me()) return;
                    if (c.state !== 'ringing') return;
                    if (Date.now() - (c.createdAt || 0) > 45000) return;
                    window.ysrCallIncoming(c, id);
                });
            });
        } catch (e) {}
    }
    window.ysrCallSubscribe = subscribeIncoming;

    function boot() {
        subscribeIncoming();
        setInterval(subscribeIncoming, 8000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
