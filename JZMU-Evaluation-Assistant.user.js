// ==UserScript==
// @name         JZMU Evaluation Assistant
// @namespace    https://jzmu.mycospxk.com/
// @version      1.0.0
// @description  通过 SaveAnswer 接口提交满分评教；两步提交，先生成计划再由用户确认。结构不符立即中止。适配脚本猫 ScriptCat。
// @author       WorkBuddy
// @match        https://jzmu.mycospxk.com/index.html*
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;

  const AES_KEY = 'nfZYwnW2ppQc3CXr';
  const AES_SALT = 'd^PrEK&c';
  const CFG_KEY = 'jzmu_eval_api_config_v1';

  // 表指纹与前端版本锁：任一不符就只读中止，绝不提交。
  const TABLE_FINGERPRINT = '24182b6e570978034342968810ac30bc252ad89515e4a7313189d0f74c1065d2';
  const SITE_VERSION = 'V4.8.0';
  const MAIN_BUNDLE = 'main.88b84f187c914170f680.js';

  const API = {
    publicKey: 'https://jzmu.mycospxk.com/apiservice/Login/GetPublicKey',
    header: 'https://jzmu.mycospxk.com/questionnaire/FinalTaskAndQuestionnaire/GetFinalQuestionnaireHeaderAsync',
    questionnaire: 'https://jzmu.mycospxk.com/questionnaire/FinalTaskAndQuestionnaire/GetFinalQuestionnaireAsync',
    taskItems: 'https://jzmu.mycospxk.com/questionnaire/FinalMyTask/GetMyTaskItemDetailAsync',
    completed: 'https://jzmu.mycospxk.com/questionnaire/FinalMyTask/GetMyTaskItemDetailHadAnswerAsync',
    save: 'https://jzmu.mycospxk.com/service/apis.do?ApiName=Mycos.JP.Questionnaire.SaveAnswer',
    skip: 'https://jzmu.mycospxk.com/service/apis.do?ApiName=Mycos.JP.Questionnaire.SkipFinalQuestionnaire',
    rollback: 'https://jzmu.mycospxk.com/service/apis.do?ApiName=Mycos.JP.Questionnaire.AnswerRollback'
  };

  const EXPECT = {
    titleQuestionCount: 10,
    optionText: '非常满意',
    scoreTitle: '总体评分',
    commentTitle: '主观评价',
    commentText: '教师的责任心很强，讲解内容丰富、生动有趣，是我心目中的好老师。',
    reason: '无'
  };

  let pendingPlan = null;

  /* ---------------- AES-128-ECB（CryptoJS 兼容） ---------------- */

  const SBOX = [
    0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
    0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
    0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
    0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
    0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
    0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
    0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
    0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
    0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
    0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
    0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
    0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
    0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
    0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
    0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
    0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
  ];
  const RCON = [0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36];

  function xtime(x) { return ((x << 1) ^ (((x >> 7) & 1) * 0x1b)) & 0xff; }

  function expandKey(keyBytes) {
    const words = [];
    for (let i = 0; i < 16; i += 4) words.push([keyBytes[i], keyBytes[i+1], keyBytes[i+2], keyBytes[i+3]]);
    for (let i = 4; i < 44; i++) {
      let t = words[i-1].slice();
      if (i % 4 === 0) {
        t = [t[1], t[2], t[3], t[0]].map((b) => SBOX[b]);
        t[0] ^= RCON[(i / 4) - 1];
      }
      words.push([
        words[i-4][0] ^ t[0], words[i-4][1] ^ t[1],
        words[i-4][2] ^ t[2], words[i-4][3] ^ t[3]
      ]);
    }
    const roundKeys = [];
    for (let r = 0; r <= 10; r++) {
      const rk = [];
      for (let w = 0; w < 4; w++) rk.push.apply(rk, words[r*4+w]);
      roundKeys.push(rk);
    }
    return roundKeys;
  }

  function addRoundKey(s, rk) { for (let i = 0; i < 16; i++) s[i] ^= rk[i]; }

  function mixColumns(s) {
    for (let c = 0; c < 4; c++) {
      const i = c * 4;
      const a0 = s[i], a1 = s[i+1], a2 = s[i+2], a3 = s[i+3];
      const all = a0 ^ a1 ^ a2 ^ a3;
      s[i]   = a0 ^ all ^ xtime(a0 ^ a1);
      s[i+1] = a1 ^ all ^ xtime(a1 ^ a2);
      s[i+2] = a2 ^ all ^ xtime(a2 ^ a3);
      s[i+3] = a3 ^ all ^ xtime(a3 ^ a0);
    }
  }

  function encryptBlock(block, roundKeys) {
    const s = block.slice();
    addRoundKey(s, roundKeys[0]);
    for (let r = 1; r < 10; r++) {
      for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]];
      let t = s.slice();
      s[0]=t[0]; s[4]=t[4]; s[8]=t[8]; s[12]=t[12];
      s[1]=t[5]; s[5]=t[9]; s[9]=t[13]; s[13]=t[1];
      s[2]=t[10]; s[6]=t[14]; s[10]=t[2]; s[14]=t[6];
      s[3]=t[15]; s[7]=t[3]; s[11]=t[7]; s[15]=t[11];
      mixColumns(s);
      addRoundKey(s, roundKeys[r]);
    }
    for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]];
    let t = s.slice();
    s[0]=t[0]; s[4]=t[4]; s[8]=t[8]; s[12]=t[12];
    s[1]=t[5]; s[5]=t[9]; s[9]=t[13]; s[13]=t[1];
    s[2]=t[10]; s[6]=t[14]; s[10]=t[2]; s[14]=t[6];
    s[3]=t[15]; s[7]=t[3]; s[11]=t[7]; s[15]=t[11];
    addRoundKey(s, roundKeys[10]);
    return s;
  }

  function aesEcbEncrypt(text, key) {
    const kb = Array.from(new TextEncoder().encode(key));
    const rk = expandKey(kb);
    const data = Array.from(new TextEncoder().encode(text));
    const pad = 16 - (data.length % 16);
    for (let i = 0; i < pad; i++) data.push(pad);
    const out = [];
    for (let i = 0; i < data.length; i += 16) {
      out.push.apply(out, encryptBlock(data.slice(i, i+16), rk));
    }
    let bin = '';
    for (const b of out) bin += String.fromCharCode(b);
    return btoa(bin);
  }

  /* ---------------- RSA PKCS#1 v1.5（Web Crypto） ---------------- */

  function hexToBase64Url(hex) {
    if (hex.length % 2) hex = '0' + hex;
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i*2, i*2+2), 16);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function bytesToHex(bytes) {
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function modPow(base, exp, mod) {
    let result = 1n;
    base %= mod;
    while (exp > 0n) {
      if (exp & 1n) result = (result * base) % mod;
      base = (base * base) % mod;
      exp >>= 1n;
    }
    return result;
  }

  async function rsaEncrypt(text, pub) {
    // 浏览器 SubtleCrypto 不支持 RSAES-PKCS1-v1_5，这里用 BigInt 手动做公钥运算。
    const n = BigInt('0x' + pub.PublicValue);
    const e = BigInt('0x' + pub.PublicKey);
    const k = Math.ceil(pub.PublicValue.length / 2); // 模长字节数，当前为 128
    const msg = new TextEncoder().encode(text);
    if (msg.length > k - 11) throw new Error('RSA 明文过长');

    // EM = 0x00 || 0x02 || PS(随机非零) || 0x00 || M
    const psLen = k - msg.length - 3;
    const ps = new Uint8Array(psLen);
    crypto.getRandomValues(ps);
    for (let i = 0; i < ps.length; i++) if (ps[i] === 0) ps[i] = 1;

    const em = new Uint8Array(k);
    em[0] = 0x00;
    em[1] = 0x02;
    em.set(ps, 2);
    em[2 + psLen] = 0x00;
    em.set(msg, 3 + psLen);

    const m = BigInt('0x' + bytesToHex(em));
    const c = modPow(m, e, n);
    return c.toString(16).padStart(k * 2, '0');
  }

  /* ---------------- 公共请求封装 ---------------- */

  function user() {
    try { return JSON.parse(localStorage.getItem('current-user') || '{}'); }
    catch (e) { return {}; }
  }

  function visitor() {
    try { return JSON.parse(localStorage.getItem('visitorObj') || '{}'); }
    catch (e) { return {}; }
  }

  function clientTime() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()) + ' ' +
           p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function systemParams(apiName, serviceType, extra) {
    const u = user();
    const sp = {
      Semester: u.CurrentSemester || new URLSearchParams(location.search).get('semester') || '',
      DegreeLevel: u.DegreeLevel || 0,
      Token: u.Token || '',
      UserCode: u.Code || '',
      UniversityCode: u.UniversityCode || '',
      ApiName: apiName,
      ClientTime: clientTime(),
      ClientId: visitor().ClientId || '',
      ClientType: 0,
      RequestOriginPageAddress: location.href
    };
    if (serviceType) sp.SERVICE_TYPE = serviceType;
    if (extra) Object.assign(sp, extra);
    return sp;
  }

  async function callApi(url, apiName, serviceType, requestParams, extraSystemParams) {
    const plain = JSON.stringify({
      SystemParams: systemParams(apiName, serviceType, extraSystemParams),
      RequestParams: requestParams || {}
    }) + AES_SALT;
    const body = aesEcbEncrypt(plain, AES_KEY);
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json; charset=utf-8' },
      body
    });
    if (!res.ok) throw new Error(apiName + ' HTTP ' + res.status);
    const json = await res.json();
    if (json.Token) {
      const u = user();
      if (u.Token !== json.Token) {
        u.Token = json.Token;
        localStorage.setItem('current-user', JSON.stringify(u));
      }
    }
    if (json.Code || json.Success === false) {
      throw new Error(apiName + ' 返回错误：' + (json.Message || json.Code));
    }
    return json.Value;
  }

  async function getPublicKey() {
    // 每次提交前都重新拉取公钥，避免页面缓存的旧公钥导致 AuthKey 失效。
    // GetPublicKey 也走加密请求，ApiName 在 SystemParams 中，URL 不带查询参数
    const plain = JSON.stringify({
      SystemParams: systemParams('Login/GetPublicKey', 'apiservice'),
      RequestParams: {}
    }) + AES_SALT;
    const res = await fetch(API.publicKey, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json; charset=utf-8' },
      body: aesEcbEncrypt(plain, AES_KEY)
    });
    const json = await res.json();
    if (json.Token) {
      const u = user();
      if (u.Token !== json.Token) {
        u.Token = json.Token;
        localStorage.setItem('current-user', JSON.stringify(u));
      }
    }
    if (!json.Value || !json.Value.PublicKey) throw new Error('获取 RSA 公钥失败');
    window.rsaPublickKey = json.Value;
    return json.Value;
  }

  /* ---------------- 页面与配置 ---------------- */

  function parseHash() {
    const segs = location.hash.replace(/^\?/, '').split('?')[0].split('/').filter(Boolean);
    // details: my-task/details/UnFinished/0/1/Final/undefined/2
    // answer:  my-task/answer/zkd/UnFinished/1/1/Final/1/0106007/2
    const idx = segs.indexOf('details') >= 0 ? segs.indexOf('details') : segs.indexOf('answer');
    if (idx < 0) return null;
    const isDetails = segs[idx] === 'details';
    const tail = segs.slice(idx + 2);
    return {
      isDetails,
      qid: isDetails ? tail[1] : tail[4],
      taskId: tail[tail.length - 1],
      courseCode: isDetails ? null : tail[tail.length - 2]
    };
  }

  function parseCourses() {
    const h = parseHash();
    if (!h || !h.isDetails) return [];
    const rows = Array.from(document.querySelectorAll('.ant-table-tbody .ant-table-row'));
    const map = new Map();
    for (const row of rows) {
      const cells = Array.from(row.children);
      if (cells.length < 6) continue;
      const statusEl = row.querySelector('[class*="TaskDetailsMainContent__status_root"]');
      const statusText = (statusEl && statusEl.innerText.trim()) || '';
      const actionCell = cells[cells.length - 1];
      const actionText = actionCell.innerText.trim();
      const status = statusText || (actionText === '查看结果' ? '已完成' : '');
      if (status !== '进行中' && status !== '已完成') continue;

      const teachers = cells[1].innerHTML.split(/<br\s*\/?>/i)
        .map((s) => { const d = document.createElement('div'); d.innerHTML = s; return (d.innerText || d.textContent || '').trim(); })
        .filter(Boolean);
      const key = row.getAttribute('data-row-key') || '';
      const courseCode = key.split('-').slice(1).join('-');
      const course = cells[0].innerText.trim();

      // 同一门课会同时出现在“进行中”和“已完成”两行，按课程代码合并展示。
      if (!map.has(courseCode)) {
        map.set(courseCode, {
          key: courseCode,
          course,
          courseCode,
          teachers: [],
          status,
          button: actionText === '评价'
            ? Array.from(actionCell.querySelectorAll('span')).find((s) => s.innerText.trim() === '评价') || null
            : null
        });
      }
      const item = map.get(courseCode);
      if (status === '进行中') item.status = '进行中';
      if (actionText === '评价' && !item.button) {
        item.button = Array.from(actionCell.querySelectorAll('span')).find((s) => s.innerText.trim() === '评价') || null;
      }
      for (const t of teachers) if (item.teachers.indexOf(t) < 0) item.teachers.push(t);
    }
    return Array.from(map.values());
  }

  let allCoursesCache = null;

  async function fetchAllCourses() {
    if (allCoursesCache) return allCoursesCache;
    const h = parseHash();
    if (!h) return parseCourses();
    const rp = {
      TaskId: Number(h.taskId), EvaType: 'Final', EvaCode: 1, StatusNew: 1, Filters: {}
    };
    const pageContext = (page) => ({
      PageIndex: page, PageSize: 200, SortBy: 'CourseName', Direction: 'asc', IsGBKSort: false
    });
    const map = new Map();
    const collect = async (url, apiName, done) => {
      let page = 1;
      let totalPages = 1;
      do {
        const v = await callApi(url, apiName, 'questionnaire', rp, { PageContext: pageContext(page) });
        if (!v) break;
        if (Number(v.TotalPages) > 0) totalPages = Number(v.TotalPages);
        for (const it of (v.Items || [])) {
          const code = String(it.CourseCode || '');
          if (!code) continue;
          if (!map.has(code)) {
            map.set(code, {
              key: code,
              course: it.CourseName || '',
              courseCode: code,
              teachers: [],
              status: done ? '已完成' : '进行中',
              button: null
            });
          }
          const c = map.get(code);
          if (!done) c.status = '进行中';
          for (const t of String(it.TeacherNames || '').split(',').map((x) => x.trim()).filter(Boolean)) {
            if (c.teachers.indexOf(t) < 0) c.teachers.push(t);
          }
        }
        page++;
      } while (page <= totalPages);
    };
    try {
      await collect(API.taskItems, 'FinalMyTask/GetMyTaskItemDetailAsync', false);
      await collect(API.completed, 'FinalMyTask/GetMyTaskItemDetailHadAnswerAsync', true);
      allCoursesCache = Array.from(map.values());
      return allCoursesCache;
    } catch (e) {
      console.warn('[JZMU-API] 直接读取课程列表失败，改用页面数据：' + e.message);
      return parseCourses();
    }
  }

  function cfg() {
    try { return GM_getValue(CFG_KEY, { courses: {} }) || { courses: {} }; }
    catch (e) { return { courses: {} }; }
  }
  function saveCfg(c) { try { GM_setValue(CFG_KEY, c); } catch (e) {} }
  function reasonCfg(all) {
    if (!all.customReason || typeof all.customReason !== 'object') {
      all.customReason = { enabled: false, text: EXPECT.reason };
    }
    if (typeof all.customReason.enabled !== 'boolean') all.customReason.enabled = false;
    if (typeof all.customReason.text !== 'string') all.customReason.text = EXPECT.reason;
    return all.customReason;
  }
  function currentReason(all) {
    const r = reasonCfg(all);
    const text = String(r.text || '').trim();
    return r.enabled && text ? text : EXPECT.reason;
  }
  function courseCfg(c, all) {
    if (!all.courses[c.key]) {
      const t = {}; c.teachers.forEach((n) => { t[n] = 'rate'; });
      all.courses[c.key] = { enabled: true, teachers: t };
    }
    return all.courses[c.key];
  }

  /* ---------------- 严格校验与计划生成 ---------------- */

  function stripTags(s) { return String(s || '').replace(/<[^>]+>/g, '').trim(); }

  async function validateQuestionnaire(items) {
    if (!Array.isArray(items) || items.length !== EXPECT.titleQuestionCount + 2) {
      throw new Error('问卷题目数 ' + (items && items.length) + '，预期 12');
    }
    let titleCount = 0, scoreItem = null, commentItem = null;
    for (const it of items) {
      const title = stripTags(it.Title);
      const opts = (((it.Props || {}).Items || {}).Options || []).map((o) => ({
        id: o.Id, title: stripTags(o.Title)
      }));
      if (title === EXPECT.scoreTitle) scoreItem = it;
      else if (title === EXPECT.commentTitle) commentItem = it;
      else if (opts.some((o) => o.title === EXPECT.optionText)) titleCount++;
    }
    if (titleCount !== EXPECT.titleQuestionCount) throw new Error('“非常满意”题数 ' + titleCount + '，预期 10');
    if (!scoreItem) throw new Error('未找到“总体评分”题');
    if (!commentItem) throw new Error('未找到“主观评价”题');
    const commentOpts = (((commentItem.Props || {}).Items || {}).Options || []);
    if (!commentOpts.some((o) => stripTags(o.Title) === EXPECT.commentText)) {
      throw new Error('主观评价首项原文不符');
    }
    return { items, scoreId: scoreItem.Id, commentId: commentItem.Id };
  }

  function buildSubjects(meta) {
    const subjects = [];
    for (const it of meta.items) {
      const title = stripTags(it.Title);
      const opts = (((it.Props || {}).Items || {}).Options || []);
      if (title === EXPECT.scoreTitle) {
        subjects.push({ SubjectId: it.Id, SubjectItems: [{ OptionId: 1, ItemScore: 100 }] });
      } else if (title === EXPECT.commentTitle) {
        const opt = opts.find((o) => stripTags(o.Title) === EXPECT.commentText);
        if (!opt) throw new Error('主观评价首项选项缺失');
        subjects.push({ SubjectId: it.Id, SubjectItems: [{ OptionId: opt.Id }] });
      } else {
        const opt = opts.find((o) => stripTags(o.Title) === EXPECT.optionText);
        if (!opt) throw new Error('题目 ' + it.Id + ' 缺少“非常满意”选项');
        subjects.push({ SubjectId: it.Id, SubjectItems: [{ OptionId: opt.Id }] });
      }
    }
    // 抓包确认：SaveAnswer 的 Subjects 按 SubjectId 升序发送（1..12），不是问卷题目数组的展示顺序。
    return subjects.sort((a, b) => a.SubjectId - b.SubjectId);
  }

  async function sha256Hex(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function fingerprintPayload(v) {
    const items = (v.Items || []).map((it) => {
      const opts = (((it.Props || {}).Items || {}).Options || []);
      return [
        it.Id, it.SequenceId, it.SubjectType, it.Score, it.Version, it.Title,
        opts.map((o) => [o.Id, o.Title, o.SortNumber])
      ];
    });
    return JSON.stringify([
      v.Id, v.Name, v.Type, v.Version, v.CreateTime, v.UpdateTime,
      v.ReasonSetting, v.Props, v.PositionOrder, items
    ]);
  }

  async function verifyEnvironment() {
    // window.config.version 是辅助信息，加载时序/路由切换时可能短暂为 undefined，
    // 不能因此拦住操作。真正决定是否可提交的是下面的前端主包检查 + 评价表指纹。
    let ver = window.config && window.config.version;
    if (!ver) {
      const qv = new URLSearchParams(location.search).get('v');
      if (qv) ver = 'V' + qv;
    }
    if (ver && ver !== SITE_VERSION) {
      throw new Error('平台版本已变化（当前 ' + ver + '，预期 ' + SITE_VERSION + '），已停止');
    }
    if (!ver) {
      console.warn('[JZMU-API] 未读取到 window.config.version，改用前端主包与表指纹校验');
    }
    const bundleOk = performance.getEntriesByType('resource')
      .some((e) => e.name && e.name.indexOf(MAIN_BUNDLE) >= 0);
    if (!bundleOk) {
      throw new Error('前端主脚本已变化（未找到 ' + MAIN_BUNDLE + '），加密方式可能改变，已停止');
    }
  }

  async function verifyTable(qv) {
    if (!qv || !Array.isArray(qv.Items)) throw new Error('问卷响应异常');
    const fp = await sha256Hex(fingerprintPayload(qv));
    if (fp !== TABLE_FINGERPRINT) {
      throw new Error('评价表指纹不符，表可能已更换（' + fp.slice(0, 16) + '…），已停止');
    }
  }

  function assert(cond, msg) { if (!cond) throw new Error(msg); }

  function answerStatusLabel(status) {
    const s = Number(status || 0);
    if (s === 0) return '未处理';
    if (s === 1) return '已忽略';
    if (s === 2) return '已提交';
    return '未知状态(' + status + ')';
  }

  function validateCourseConfig(courses, all) {
    const keys = new Set();
    const codes = new Set();
    for (const c of courses) {
      if (c.status === '已完成') continue;
      const cc = courseCfg(c, all);
      assert(!keys.has(c.key), '课程标识重复：' + c.key);
      keys.add(c.key);
      assert(!!c.courseCode, '课程「' + c.course + '」缺少课程代码');
      assert(!codes.has(c.courseCode), '课程代码重复：' + c.courseCode);
      codes.add(c.courseCode);
      assert(c.teachers.length > 0, '课程「' + c.course + '」没有教师');
      const seen = new Set();
      for (const n of c.teachers) {
        assert(!seen.has(n), '课程「' + c.course + '」教师重名：' + n);
        seen.add(n);
        const mode = cc.teachers[n] || 'rate';
        assert(['rate', 'ignore', 'skip'].indexOf(mode) >= 0, '教师「' + n + '」模式非法：' + mode);
      }
      const rate = c.teachers.filter((n) => (cc.teachers[n] || 'rate') === 'rate');
      assert(rate.length > 0, '课程「' + c.course + '」至少要保留一位“一键满分”老师');
    }
  }

  function validateHeaderCourse(c, courseInfo, qv) {
    assert(!!courseInfo, '课程「' + c.course + '」未返回 CourseList');
    assert(courseInfo.CourseCode === c.courseCode,
      '课程代码不一致：页面 ' + c.courseCode + '，接口 ' + courseInfo.CourseCode);
    assert(courseInfo.CourseName === c.course,
      '课程名不一致：页面 ' + c.course + '，接口 ' + courseInfo.CourseName);
    if (courseInfo.Version != null) {
      assert(Number(courseInfo.Version) === Number(qv.Version),
        '问卷版本不一致：header ' + courseInfo.Version + '，问卷 ' + qv.Version);
    }
    const list = courseInfo.TeacherList || [];
    assert(list.length > 0, '课程「' + c.course + '」教师列表为空');
    const names = list.map((t) => t.TeacherName);
    assert(new Set(names).size === names.length, '课程「' + c.course + '」接口教师列表重名');
    const ids = list.map((t) => t.DetailId);
    assert(ids.every((id) => Number.isInteger(Number(id)) && Number(id) > 0),
      '课程「' + c.course + '」存在非法 DetailId');
    assert(new Set(ids.map(String)).size === ids.length, '课程「' + c.course + '」DetailId 重复');
  }

  function validatePlanBasics(plan, qv, u, qid) {
    const todo = plan.filter((p) => !p.skip);
    assert(todo.length > 0, '没有可执行的教师');
    const keys = new Set();
    const ids = new Set();
    for (const p of todo) {
      assert(p.action === 'rate' || p.action === 'ignore', '计划项 action 非法：' + p.action);
      assert(!!p.course && !!p.teacher, '计划项缺少课程或教师');
      const key = p.course + '|' + p.teacher;
      assert(!keys.has(key), '计划中教师重复：' + key);
      keys.add(key);
      assert(Number.isInteger(Number(p.detailId)) && Number(p.detailId) > 0,
        '计划项 DetailId 非法：' + p.detailId);
      assert(!ids.has(String(p.detailId)), '计划中 DetailId 重复：' + p.detailId);
      ids.add(String(p.detailId));

      const rp = p.requestParams;
      assert(!!rp, '计划项缺少 RequestParams');
      assert(rp.PersonCode === u.Code, '计划项 PersonCode 与登录用户不一致');

      if (p.action === 'rate') {
        assert(rp.QuestionnaireId === qid, '评分请求 QuestionnaireId 不一致');
        assert(Number(rp.Version) === Number(qv.Version), '评分请求 Version 不一致');
        assert(Array.isArray(rp.Subjects) && rp.Subjects.length === 12,
          '评分请求 Subjects 数量不是 12');
        rp.Subjects.forEach((s, i) => {
          assert(s.SubjectId === i + 1, 'Subjects 顺序异常：' + s.SubjectId);
          assert(Array.isArray(s.SubjectItems) && s.SubjectItems.length === 1,
            '题目 ' + s.SubjectId + ' 答案数量异常');
          const si = s.SubjectItems[0];
          assert(Number.isInteger(si.OptionId) && si.OptionId > 0,
            '题目 ' + s.SubjectId + ' OptionId 非法');
          if (s.SubjectId === 9) assert(si.ItemScore === 100, '总体评分不是 100');
        });
        let reason = null;
        try { reason = JSON.parse(rp.QTResultValue); } catch (e) {}
        const expectedReason = (plan.meta && typeof plan.meta.reason === 'string')
          ? plan.meta.reason : EXPECT.reason;
        assert(reason && reason.EvaluateReason === expectedReason,
          '评分原因不是“' + expectedReason + '”');
        if (qv.ReasonSetting) {
          try {
            const rs = JSON.parse(qv.ReasonSetting);
            if (rs.IsSetTxtNum) {
              assert(String(expectedReason).length <= Number(rs.MaxTxtNum), '评分原因超过字数限制');
            }
          } catch (e) {}
        }
      } else {
        assert(Number(rp.QuestionnaireId) === Number(qv.Id), '忽略请求 QuestionnaireId 不一致');
        assert(Number(rp.Version) === Number(qv.Version), '忽略请求 Version 不一致');
        assert(rp.TotalAnsweredSecond === 0, '忽略请求 TotalAnsweredSecond 应为 0');
      }
    }
  }

  async function buildPlan() {
    await verifyEnvironment();
    const all = cfg();
    const reason = currentReason(all);
    const courses = await fetchAllCourses();
    const h = parseHash();
    if (!h || !h.isDetails) throw new Error('请在任务详情页使用');
    validateCourseConfig(courses, all);
    const qid = h.qid || '1';
    const taskId = h.taskId || '2';
    if (!/^\d+$/.test(qid)) throw new Error('解析问卷 ID 失败，得到“' + qid + '”，请确认当前是任务详情页');
    if (!/^\d+$/.test(taskId)) throw new Error('解析任务 ID 失败，得到“' + taskId + '”');
    const u = user();
    if (!u.Token) throw new Error('未找到登录 Token');
    if (!u.Code) throw new Error('未找到登录用户 Code');
    if (!visitor().ClientId) throw new Error('未找到 ClientId');

    const qv = await callApi(API.questionnaire, 'FinalTaskAndQuestionnaire/GetFinalQuestionnaireAsync',
      'questionnaire', { QuestionnaireType: 'Final', Id: qid });
    await verifyTable(qv);
    assert(String(qv.Id) === qid, '问卷 ID 不一致：URL ' + qid + '，接口 ' + qv.Id);
    assert(Number(qv.Version) > 0, '问卷版本非法：' + qv.Version);
    const meta = await validateQuestionnaire(qv && qv.Items);
    const subjects = buildSubjects(meta);
    const version = (qv && qv.Version) || 2;

    const plan = [];
    for (const c of courses) {
      if (c.status === '已完成') continue;
      const cc = courseCfg(c, all);
      if (!cc.enabled) continue;
      const names = c.teachers.filter((n) => cc.teachers[n] === 'rate');
      if (!names.length) throw new Error('课程「' + c.course + '」至少要保留一位“一键满分”老师');
      const header = await callApi(API.header, 'FinalTaskAndQuestionnaire/GetFinalQuestionnaireHeaderAsync',
        'questionnaire', {
          PersonCode: u.Code || '', QuestionnaireId: qid, QId: qid, TaskId: taskId,
          QuestionnaireType: 'Final', CourseCode: c.courseCode
        });
      const courseInfo = header && header.CourseList && header.CourseList[0];
      validateHeaderCourse(c, courseInfo, qv);

      // 以 header 返回的完整教师列表为准：已忽略的老师不在页面列表里，但这里仍然要列出并标注。
      for (const t of courseInfo.TeacherList) {
        const name = t.TeacherName;
        const st = Number(t.AnswerStatus || 0);
        assert([0, 1, 2].indexOf(st) >= 0,
          '教师「' + name + '」AnswerStatus 非法：' + t.AnswerStatus);
        const mode = cc.teachers[name] || (st === 1 ? 'ignore' : 'rate');
        assert(['rate', 'ignore', 'skip'].indexOf(mode) >= 0,
          '教师「' + name + '」模式非法：' + mode);

        if (st !== 0) {
          plan.push({
            skip: true,
            action: mode,
            course: c.course,
            teacher: name,
            detailId: t.DetailId,
            reason: answerStatusLabel(st) + '（AnswerStatus=' + st + '）'
          });
          continue;
        }

        if (mode === 'rate') {
          plan.push({
            skip: false,
            action: 'rate',
            course: c.course,
            teacher: name,
            detailId: t.DetailId,
            requestParams: {
              DetailId: t.DetailId,
              status: 'normal',
              QuestionnaireId: qid,
              QuestionnaireType: 'Final',
              Version: version,
              PersonCode: u.Code || '',
              TotalAnsweredSecond: 21,
              ClientType: 0,
              Subjects: subjects,
              QTResultValue: JSON.stringify({ EvaluateReason: reason }),
              IsChange: 0
            }
          });
        } else if (mode === 'ignore') {
          plan.push({
            skip: false,
            action: 'ignore',
            course: c.course,
            teacher: name,
            detailId: t.DetailId,
            requestParams: {
              PersonCode: u.Code || '',
              QuestionnaireId: Number(qid),
              QuestionnaireType: 'Final',
              DetailId: t.DetailId,
              TotalAnsweredSecond: 0,
              Version: version,
              ClientType: 0
            }
          });
        } else {
          plan.push({ skip: true, action: 'skip', course: c.course, teacher: name,
            detailId: t.DetailId, reason: '已设为不评教' });
        }
      }
    }
    plan.meta = {
      qid,
      taskId,
      version: qv.Version,
      reason,
      fingerprint: await sha256Hex(fingerprintPayload(qv))
    };
    validatePlanBasics(plan, qv, u, qid);
    return plan;
  }

  async function submitOne(item, pub) {
    if (item.action === 'ignore') {
      const res = await callApi(API.skip, 'Mycos.JP.Questionnaire.SkipFinalQuestionnaire', null, item.requestParams);
      if (res !== true) throw new Error(item.teacher + '：忽略接口未返回 Value=true');
      return true;
    }
    const rp = Object.assign({}, item.requestParams);
    rp.AuthKey = await rsaEncrypt(rp.DetailId + '&' + rp.PersonCode, pub);
    const res = await callApi(API.save, 'Mycos.JP.Questionnaire.SaveAnswer', null, rp);
    if (res !== true) throw new Error(item.teacher + '：评分接口未返回 Value=true');
    return true;
  }

  /* ---------------- MD3 UI ---------------- */

  GM_addStyle(`
    #jzmu-api-root,#jzmu-api-toast,#jzmu-api-modal{--p:#0B57D0;--on-p:#FFFFFF;--bg:#F0F4F9;--surface:#FFFFFF;--txt:#1F1F1F;--mut:#444746;--outline:#C4C7C5;--outline-variant:#DDE1E5;--outline-strong:#747775;--err:#B3261E;--state:rgba(11,87,208,.08);--shadow:0 1px 3px rgba(0,0,0,.3),0 4px 8px 3px rgba(0,0,0,.15);--font:Roboto,"Google Sans Text",-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",Arial,sans-serif}
    #jzmu-api-backdrop{position:fixed;inset:0;z-index:2147482990;background:rgba(0,0,0,.48);opacity:0;pointer-events:none;transition:opacity .22s ease}
    #jzmu-api-backdrop.jz-show{opacity:1;pointer-events:auto}
    #jzmu-api-backdrop.jz-modal-open{z-index:2147483001}
    #jzmu-api-root{position:fixed;inset:0;z-index:2147483000;font-family:var(--font);color:var(--txt);pointer-events:none}
    .jz-close{position:absolute;z-index:6;right:0;top:0;transform:none;width:36px;height:36px;padding:0;border:0;border-radius:0;background:transparent;color:var(--mut,#444746);font-size:22px;line-height:36px;text-align:center;cursor:pointer}
    .jz-close:hover{background:transparent;color:var(--p,#0B57D0)}
    #jzmu-api-fab{position:fixed;right:18px;bottom:auto;top:50%;transform:translateY(-50%);width:auto;min-width:118px;height:44px;padding:0 18px;border:0;border-radius:999px;background:var(--p);color:var(--on-p);box-shadow:var(--shadow);cursor:grab;font-family:var(--font);font-size:13px;font-weight:650;line-height:44px;white-space:nowrap;pointer-events:auto;touch-action:none;user-select:none;transition:box-shadow .2s ease}
    #jzmu-api-fab:hover{box-shadow:var(--shadow)}
    .jz-fab-icon{margin-right:8px;font-size:16px;line-height:1}
    #jzmu-api-fab.dragging{cursor:grabbing;transition:none}
    #jzmu-api-panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 48px);overflow:auto;box-sizing:border-box;padding:24px;border-radius:28px;background:var(--bg);box-shadow:var(--shadow);pointer-events:auto;display:none;font-size:14px}
    #jzmu-api-panel.jz-open{display:block;animation:jzPanelIn .28s cubic-bezier(.2,.8,.2,1)}
    #jzmu-api-panel,#jzmu-api-modal{scrollbar-width:none;-ms-overflow-style:none}
    #jzmu-api-panel::-webkit-scrollbar,#jzmu-api-modal::-webkit-scrollbar{width:0;height:0;display:none}
    #jzmu-api-panel.jz-closing{animation:jzPanelOut .18s ease forwards}
    .jz-layout{display:block}
    .jz-master{display:flex;align-items:center;gap:8px;background:var(--surface,#fff);border-radius:14px;padding:10px 14px;margin-bottom:12px;font-size:13px;font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.06)}
    .jz-master input{width:16px;height:16px;accent-color:var(--p,#0B57D0);cursor:pointer}
    .jz-header{position:relative;display:block;width:auto;min-height:36px;padding:0 44px 0 0;margin:0 0 12px;background:transparent;border:0;border-radius:0;box-shadow:none}
    .jz-left,.jz-right{min-width:0}
    .jz-title{font-size:18px;font-weight:650;margin:0;line-height:36px}
    .jz-loading{padding:40px 16px;text-align:center;color:var(--mut);font-size:14px}
    .jz-sub{font-size:12px;color:var(--mut);line-height:1.5;margin-bottom:12px}
    .jz-intro{background:var(--surface);border-radius:16px;padding:14px 16px;margin-bottom:16px;font-size:12.5px;line-height:1.65;color:var(--mut)}
    .jz-intro p{margin:0 0 5px}
    .jz-intro p:last-child{margin-bottom:0}
    .jz-intro .jz-brand{color:var(--p);font-weight:650}
    .jz-intro .jz-emp{color:var(--err,#B3261E);font-weight:700}
    .jz-log{margin-top:12px;background:var(--surface);border-radius:16px;padding:12px 14px}
    .jz-log-row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--outline-variant);font-size:12.5px}
    .jz-log-row:last-child{border-bottom:0}
    .jz-log-row .jz-log-act{color:var(--p);font-weight:600;white-space:nowrap}
    .jz-card{background:#fff;border:0;border-radius:16px;padding:12px;margin-bottom:10px;box-shadow:0 1px 2px rgba(0,0,0,.06)}
    .jz-card.done{background:#F0F4F9;color:var(--mut)}
    .jz-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
    .jz-course{font-weight:600;font-size:14px}
    .jz-teacher{display:grid;grid-template-columns:1fr 132px;justify-items:start;align-items:center;gap:12px;font-size:13px;padding:7px 0;border-top:1px solid var(--outline-variant)}
    .jz-teacher>.jz-select,.jz-teacher>.jz-status,.jz-teacher>.jz-rollback{justify-self:end}
    .jz-select{width:132px;border:1px solid var(--outline);border-radius:8px;padding:5px 6px;font-family:var(--font);font-size:12px;background:#fff;color:var(--txt)}
    .jz-input{width:100%;box-sizing:border-box;border:1px solid var(--outline);border-radius:10px;padding:9px 10px;margin-top:10px;font-family:var(--font);font-size:13px;background:#fff;color:var(--txt)}
    .jz-custom{margin:4px 0 12px;background:var(--surface,#fff);border-radius:16px;padding:12px 14px;box-shadow:0 1px 2px rgba(0,0,0,.06)}
    .jz-custom-head{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;font-weight:600}
    .jz-custom-head input{width:16px;height:16px;accent-color:var(--p,#0B57D0);cursor:pointer}
    .jz-textarea{min-height:72px;resize:vertical;line-height:1.5}
    .jz-textarea:disabled{background:#E9EEF6;color:var(--mut)}
    .jz-status{flex:none;border-radius:100px;padding:4px 10px;font-size:12px;font-weight:600;background:#E9EEF6;color:var(--mut)}
    .jz-status.submitted{background:#D3E3FD;color:#041E49}
    .jz-status.ignored{background:#F0F4F9;color:#444746}
    .jz-rollback{flex:none;border:1px solid var(--p);border-radius:100px;background:transparent;color:var(--p);font-family:var(--font);font-size:12px;font-weight:600;padding:5px 12px;cursor:pointer}
    .jz-rollback:hover{background:var(--md-state,rgba(11,87,208,.08))}
    #jzmu-api-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483002;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 64px);overflow:auto;box-sizing:border-box;border-radius:28px;background:var(--bg,#F0F4F9);color:var(--txt,#1F1F1F);box-shadow:var(--shadow);opacity:0;pointer-events:none}
    #jzmu-api-modal.jz-show{opacity:1;pointer-events:auto;animation:jzModalIn .28s cubic-bezier(.2,.8,.2,1)}
    #jzmu-api-modal.jz-closing{animation:jzModalOut .18s ease forwards}
    .jz-modal-head{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;padding:20px 24px 12px;background:var(--bg);border-bottom:1px solid var(--outline-variant)}
    .jz-modal-title{font-size:18px;font-weight:650;color:var(--md-on-primary-container,#041E49)}
    .jz-modal-body{padding:18px 24px}
    .jz-modal-actions{display:flex;gap:10px;padding:0 24px 22px}
    .jz-modal-actions .jz-btn{margin-top:0}
    .jz-btn{width:100%;border:0;border-radius:100px;padding:10px 14px;margin-top:8px;background:var(--p);color:#fff;font-family:var(--font);font-size:13px;font-weight:600;cursor:pointer}
    .jz-btn.secondary{background:transparent;color:var(--p);border:1px solid var(--p)}
    .jz-btn.danger{background:var(--err)}
    .jz-btn:disabled{opacity:.45;cursor:default}
    .jz-note{font-size:12px;line-height:1.55;color:var(--mut);background:#E9EEF6;border-radius:10px;padding:8px 10px;margin-bottom:10px}
    .jz-warn{color:var(--err);font-weight:600}
    pre.jz-json{max-height:260px;overflow:auto;background:#fff;border:1px solid var(--outline);border-radius:10px;padding:10px;font-size:11px;line-height:1.45;white-space:pre-wrap;word-break:break-all}
    #jzmu-api-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(20px);z-index:2147483001;max-width:min(760px,92vw);padding:12px 14px 12px 18px;border-radius:22px;background:#2D2F31;color:#F2F2F2;font-family:var(--font);font-size:13px;box-shadow:var(--shadow);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;display:flex;align-items:center;gap:12px}
    #jzmu-api-toast.jz-show{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto}
    #jzmu-api-toast .jz-toast-text{white-space:pre-wrap;word-break:break-word;user-select:text;-webkit-user-select:text;cursor:text;flex:1;line-height:1.5}
    #jzmu-api-toast .jz-toast-copy{flex:none;border:1px solid rgba(255,255,255,.45);border-radius:100px;background:transparent;color:#F2F2F2;font-family:var(--font);font-size:12px;padding:4px 10px;cursor:pointer}
    #jzmu-api-toast .jz-toast-copy:hover{background:rgba(255,255,255,.12)}
    @keyframes jzPanelIn{from{opacity:0;transform:translate(-50%,-46%) scale(.96)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
    @keyframes jzPanelOut{from{opacity:1;transform:translate(-50%,-50%) scale(1)}to{opacity:0;transform:translate(-50%,-54%) scale(.96)}}
    @keyframes jzModalIn{from{opacity:0;transform:translate(-50%,-44%) scale(.94)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
    @keyframes jzModalOut{from{opacity:1;transform:translate(-50%,-50%) scale(1)}to{opacity:0;transform:translate(-50%,-56%) scale(.94)}}
  `);

  function toast(msg, warn) {
    let t = document.getElementById('jzmu-api-toast');
    if (!t) { t = document.createElement('div'); t.id = 'jzmu-api-toast'; document.body.appendChild(t); }
    const full = (warn ? '⚠ ' : '') + msg;
    t._text = full;
    t.innerHTML = '<span class="jz-toast-text"></span><button type="button" class="jz-toast-copy">复制</button>';
    t.querySelector('.jz-toast-text').textContent = full;
    const copyBtn = t.querySelector('.jz-toast-copy');
    copyBtn.onclick = async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(t._text || full);
        } else {
          const ta = document.createElement('textarea');
          ta.value = t._text || full;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        copyBtn.textContent = '已复制';
        setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = '复制'; }, 1500);
      } catch (e) {
        copyBtn.textContent = '复制失败';
      }
    };
    t.classList.add('jz-show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('jz-show'), warn ? 12000 : 7000);
    console.log('[JZMU-API]', msg);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function syncFabVisibility() {
    const fab = document.getElementById('jzmu-api-fab');
    if (!fab) return;
    const show = !!parseHash(); // details / answer 页面才显示
    fab.style.display = show ? '' : 'none';
    if (!show) {
      const p = document.getElementById('jzmu-api-panel');
      const m = document.getElementById('jzmu-api-modal');
      if (p && p.classList.contains('jz-open')) closePanel();
      if (m && m.classList.contains('jz-show')) closeModal();
    }
  }

  function syncBackdrop() {
    const bd = document.getElementById('jzmu-api-backdrop');
    if (!bd) return;
    const panelOpen = document.getElementById('jzmu-api-panel')?.classList.contains('jz-open');
    const modalOpen = document.getElementById('jzmu-api-modal')?.classList.contains('jz-show');
    bd.classList.toggle('jz-show', !!(panelOpen || modalOpen));
    bd.classList.toggle('jz-modal-open', !!modalOpen);
  }

  function openPanel() {
    const p = document.getElementById('jzmu-api-panel');
    p.classList.remove('jz-closing');
    p.classList.add('jz-open');
    syncBackdrop();
    render();
  }

  function closePanel() {
    const p = document.getElementById('jzmu-api-panel');
    if (!p || !p.classList.contains('jz-open')) return;
    p.classList.add('jz-closing');
    setTimeout(() => {
      p.classList.remove('jz-open');
      p.classList.remove('jz-closing');
      syncBackdrop();
    }, 180);
    syncBackdrop();
  }

  function openModal() {
    const m = document.getElementById('jzmu-api-modal');
    m.classList.remove('jz-closing');
    m.classList.add('jz-show');
    syncBackdrop();
  }

  function closeModal() {
    const m = document.getElementById('jzmu-api-modal');
    if (!m || !m.classList.contains('jz-show')) return;
    m.classList.add('jz-closing');
    setTimeout(() => {
      m.classList.remove('jz-show');
      m.classList.remove('jz-closing');
      syncBackdrop();
    }, 180);
    syncBackdrop();
  }

  function ensureUI() {
    if (document.getElementById('jzmu-api-root')) return;
    const backdrop = document.createElement('div');
    backdrop.id = 'jzmu-api-backdrop';
    backdrop.addEventListener('click', () => {
      const modal = document.getElementById('jzmu-api-modal');
      if (modal && modal.classList.contains('jz-show')) closeModal();
      else closePanel();
    });
    document.body.appendChild(backdrop);

    const root = document.createElement('div');
    root.id = 'jzmu-api-root';
    root.innerHTML = '<button id="jzmu-api-fab" title="评教助手（可拖拽）"><span class="jz-fab-icon">★</span><span>评教助手</span></button><div id="jzmu-api-panel"></div>';
    document.body.appendChild(root);

    const modal = document.createElement('div');
    modal.id = 'jzmu-api-modal';
    modal.innerHTML = '<div class="jz-modal-head"><span class="jz-modal-title">确认提交</span>' +
      '<button type="button" class="jz-close" id="jz-modal-close" title="关闭">×</button></div>' +
      '<div class="jz-modal-body" id="jz-modal-body"></div>' +
      '<div class="jz-modal-actions">' +
      '<button type="button" class="jz-btn danger" id="jz-confirm">确认提交（不可撤回）</button>' +
      '<button type="button" class="jz-btn secondary" id="jz-modal-cancel">返回</button></div>';
    document.body.appendChild(modal);

    const fab = document.getElementById('jzmu-api-fab');
    try {
      const saved = JSON.parse(localStorage.getItem('jzmu_api_fab_pos') || 'null');
      if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
        fab.style.left = saved.left + 'px';
        fab.style.top = saved.top + 'px';
        fab.style.right = 'auto';
        fab.style.transform = 'none';
      }
    } catch (e) {}

    let drag = null;
    fab.addEventListener('pointerdown', (e) => {
      const r = fab.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false };
      try { fab.setPointerCapture(e.pointerId); } catch (err) {}
      fab.classList.add('dragging');
    });
    fab.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      fab.style.left = Math.max(4, Math.min(window.innerWidth - fab.offsetWidth - 4, drag.left + dx)) + 'px';
      fab.style.top = Math.max(4, Math.min(window.innerHeight - fab.offsetHeight - 4, drag.top + dy)) + 'px';
      fab.style.right = 'auto';
      fab.style.transform = 'none';
    });
    fab.addEventListener('pointerup', (e) => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      fab.classList.remove('dragging');
      try { fab.releasePointerCapture(e.pointerId); } catch (err) {}
      if (moved) {
        try {
          localStorage.setItem('jzmu_api_fab_pos', JSON.stringify({
            left: parseFloat(fab.style.left), top: parseFloat(fab.style.top)
          }));
        } catch (err) {}
        return;
      }
      const p = document.getElementById('jzmu-api-panel');
      if (p.classList.contains('jz-open')) closePanel();
      else openPanel();
    });
    document.getElementById('jz-modal-close').addEventListener('click', closeModal);
    document.getElementById('jz-modal-cancel').addEventListener('click', closeModal);
    try { GM_registerMenuCommand('JZMU评教助手：打开面板', openPanel); } catch (e) {}
    syncFabVisibility();
  }

  let headerCache = {};

  async function fetchCourseInfo(c) {
    if (headerCache[c.courseCode]) return headerCache[c.courseCode];
    const h = parseHash();
    if (!h || !h.qid || !h.taskId) return null;
    const u = user();
    if (!u.Token || !u.Code) return null;
    try {
      const header = await callApi(API.header,
        'FinalTaskAndQuestionnaire/GetFinalQuestionnaireHeaderAsync', 'questionnaire', {
          PersonCode: u.Code, QuestionnaireId: h.qid, QId: h.qid, TaskId: h.taskId,
          QuestionnaireType: 'Final', CourseCode: c.courseCode
        });
      const info = header && header.CourseList && header.CourseList[0];
      if (info) headerCache[c.courseCode] = info;
      return info || null;
    } catch (e) {
      console.warn('[JZMU-API] 读取教师状态失败：' + e.message);
      return null;
    }
  }

  function openConfirmModal() {
    if (!pendingPlan) { toast('请先生成提交计划', true); return; }
    const body = document.getElementById('jz-modal-body');
    const todo = pendingPlan.filter((p) => !p.skip);
    const skipped = pendingPlan.filter((p) => p.skip);
    let html = '<div class="jz-note">共 ' + pendingPlan.length + ' 位老师：待处理 ' + todo.length +
      ' 位，跳过 ' + skipped.length + ' 位。确认后会再次校验评价表与页面状态。</div>';
    html += '<div class="jz-log" id="jz-log">';
    for (const p of todo) {
      const act = p.action === 'rate' ? '一键满分' : '忽略问卷';
      const key = p.course + '|' + p.teacher + '|' + p.detailId;
      html += '<div class="jz-log-row" data-key="' + escapeHtml(key) + '"><span>' +
        escapeHtml(p.course + ' · ' + p.teacher) + '</span><span class="jz-log-act">' +
        escapeHtml(act) + '</span></div>';
    }
    for (const p of skipped) {
      const reason = String(p.reason || '').replace(/（AnswerStatus=\d+）/g, '');
      html += '<div class="jz-log-row"><span>' +
        escapeHtml(p.course + ' · ' + p.teacher) + '</span><span class="jz-log-act">' +
        escapeHtml(reason) + '</span></div>';
    }
    html += '</div>';
    body.innerHTML = html;

    document.getElementById('jz-confirm').onclick = async () => {
      try {
        const cur = parseHash();
        assert(cur && cur.qid === pendingPlan.meta.qid && cur.taskId === pendingPlan.meta.taskId,
          '页面路由在预览后发生变化，已中止');
        await verifyEnvironment();
        const fresh = await callApi(API.questionnaire,
          'FinalTaskAndQuestionnaire/GetFinalQuestionnaireAsync',
          'questionnaire',
          { QuestionnaireType: 'Final', Id: pendingPlan.meta.qid });
        await verifyTable(fresh);
        const fp = await sha256Hex(fingerprintPayload(fresh));
        assert(fp === pendingPlan.meta.fingerprint, '评价表在预览后发生变化，已中止');
        assert(Number(fresh.Version) === Number(pendingPlan.meta.version), '问卷版本在预览后发生变化，已中止');
        validatePlanBasics(pendingPlan, fresh, user(), pendingPlan.meta.qid);

        toast('开始提交，共 ' + todo.length + ' 位老师…');
        const log = document.getElementById('jz-log');
        const addLog = (course, teacher, act, key) => {
          if (!log) return null;
          const row = document.createElement('div');
          row.className = 'jz-log-row';
          if (key) row.setAttribute('data-key', key);
          const left = document.createElement('span');
          left.textContent = course + (teacher ? ' · ' + teacher : '');
          const right = document.createElement('span');
          right.className = 'jz-log-act';
          right.textContent = act;
          row.appendChild(left);
          row.appendChild(right);
          log.appendChild(row);
          return row;
        };
        const setRow = (key, act) => {
          if (!log) return;
          const row = Array.from(log.children).find((r) => r.getAttribute('data-key') === key);
          if (row) row.querySelector('.jz-log-act').textContent = act;
          else addLog('提交队列', '', '完成 ' + act);
        };
        addLog('提交队列', '', '开始处理 ' + todo.length + ' 位', 'queue-start');
        const pub = await getPublicKey();
        const executed = new Set();
        let done = 0;
        for (const item of todo) {
          const key = item.course + '|' + item.teacher + '|' + item.detailId;
          assert(!executed.has(key), '检测到重复执行项：' + key);
          executed.add(key);
          const act = item.action === 'rate' ? '一键满分' : '忽略问卷';
          setRow(key, '处理中 · ' + act);
          await submitOne(item, pub);
          setRow(key, '已完成 · ' + act);
          done++;
        }
        setRow('queue-end', '完成 ' + done + ' 位');
        addLog('提交队列', '', '完成 ' + done + ' 位', 'queue-end');
        pendingPlan = null;
        headerCache = {};
        closeModal();
        render();
        toast('全部处理完成：' + done + ' 位老师。请刷新原网页以更新评教状态。');
      } catch (e) {
        toast('提交中止：' + e.message, true);
      }
    };
    openModal();
  }

  async function render() {
    const panel = document.getElementById('jzmu-api-panel');
    if (!panel) return;
    panel.innerHTML = '<div class="jz-loading">加载中…</div>';
    const all = cfg();
    const rc = reasonCfg(all);
    const courses = await fetchAllCourses();

    let html = '<div class="jz-header"><div class="jz-title">JZMU评教助手</div>' +
      '<button type="button" class="jz-close" id="jz-panel-close" title="最小化">×</button></div>';
    html += '<div class="jz-intro">' +
      '<p><strong class="jz-emp">“忽略问卷”会将该教师标记为忽略问卷状态并视为完成；只有“不评教”才会不做任何处理，直接跳过该教师的评教。</strong></p>' +
      '<p>本工具仅测试过本科评教，旨在帮助希望给每位老师默认评高分的同学快速完成评分。</p>' +
      '<p>测试时间为 2026 年 12 月 14 日；后续若评教表内容发生变动，<strong class="jz-emp">工具可能失效或被禁止使用，不保证继续适配。</strong></p>' +
      '<p><strong class="jz-emp">本程序不对造成的一切后果负责，所有后果请自行承担，</strong>使用前请谨慎确认。</p>' +
      '<p>可在最下方选择是否自定义评教原因。</p>' +
      '<p>提交完成后，原网页需要刷新才能更新评教状态。</p>' +
      '<p class="jz-brand">By WorkBuddy · Ver1.0.0</p>' +
      '</div>';
    const selectableCourses = courses.filter((c) => c.status !== '已完成');
    const allEnabled = selectableCourses.length > 0 &&
      selectableCourses.every((c) => courseCfg(c, all).enabled);
    html += '<label class="jz-master"><input type="checkbox" id="jz-all-enabled"' +
      (allEnabled ? ' checked' : '') + (selectableCourses.length ? '' : ' disabled') +
      '> 全部评教</label>';
    html += '<div class="jz-layout">';

    for (const c of courses) {
      const cc = courseCfg(c, all);
      html += '<div class="jz-card' + (c.status === '已完成' ? ' done' : '') + '" data-key="' + escapeHtml(c.key) + '">';
      html += '<div class="jz-card-head"><span class="jz-course">' + escapeHtml(c.course) +
        ' <span class="jz-status">' + escapeHtml(c.status) + '</span></span>';
      if (c.status !== '已完成') {
        html += '<label><input type="checkbox" class="jz-enabled"' + (cc.enabled ? ' checked' : '') + '> 评教</label>';
      }
      html += '</div>';
      let teacherList = c.teachers.map((name) => ({ name, status: 0, detailId: 0 }));
      const info = await fetchCourseInfo(c);
      if (info && Array.isArray(info.TeacherList) && info.TeacherList.length) {
        teacherList = info.TeacherList.map((t) => ({
          name: t.TeacherName,
          status: Number(t.AnswerStatus || 0),
          detailId: t.DetailId
        }));
      }
      for (const t of teacherList) {
        if (t.status === 2) {
          html += '<div class="jz-teacher"><span>' + escapeHtml(t.name) + '</span><span class="jz-status submitted">已提交</span></div>';
          continue;
        }
        if (t.status === 1) {
          html += '<div class="jz-teacher"><span>' + escapeHtml(t.name) +
            '</span><button type="button" class="jz-rollback" data-teacher="' + escapeHtml(t.name) +
            '" data-detailid="' + Number(t.detailId || 0) + '">取消忽略</button></div>';
          continue;
        }
        const mode = cc.teachers[t.name] || 'rate';
        html += '<div class="jz-teacher"><span>' + escapeHtml(t.name) + '</span><select class="jz-select" data-teacher="' + escapeHtml(t.name) + '">';
        html += '<option value="rate"' + (mode === 'rate' ? ' selected' : '') + '>一键满分</option>';
        html += '<option value="ignore"' + (mode === 'ignore' ? ' selected' : '') + '>忽略问卷</option>';
        html += '<option value="skip"' + (mode === 'skip' ? ' selected' : '') + '>不评教</option>';
        html += '</select></div>';
      }
      html += '</div>';
    }

    html += '</div>';
    html += '<div class="jz-custom">' +
      '<label class="jz-custom-head"><span>自定义高分评教原因</span>' +
      '<input type="checkbox" id="jz-custom-toggle"' + (rc.enabled ? ' checked' : '') + '></label>' +
      '<textarea id="jz-custom-reason" class="jz-input jz-textarea" placeholder="输入高分评教原因"' +
      (rc.enabled ? '' : ' disabled') + '>' + escapeHtml(rc.text) + '</textarea>' +
      '<div class="jz-note" id="jz-custom-hint">' +
      (rc.enabled
        ? '已开启：将使用上方文字作为一键满分的评分原因。'
        : '已关闭：文本框不可输入，评分原因会提交为“无”。') +
      '</div></div>';
    html += '<button class="jz-btn" id="jz-preview">提交</button>';
    if (pendingPlan) {
      const todo = pendingPlan.filter((p) => !p.skip);
      const skipped = pendingPlan.filter((p) => p.skip);
      html += '<div class="jz-note">计划已生成：待处理 ' + todo.length + ' 位老师，跳过 ' + skipped.length +
        ' 位。确认明细请在独立窗口中查看；提交操作不可撤回。</div>';
    }
    panel.innerHTML = html;

    document.getElementById('jz-panel-close').addEventListener('click', closePanel);

    const customToggle = document.getElementById('jz-custom-toggle');
    const customInput = document.getElementById('jz-custom-reason');
    const customHint = document.getElementById('jz-custom-hint');
    customToggle.addEventListener('change', () => {
      rc.enabled = customToggle.checked;
      customInput.disabled = !rc.enabled;
      customHint.textContent = rc.enabled
        ? '已开启：将使用上方文字作为一键满分的评分原因。'
        : '已关闭：文本框不可输入，评分原因会提交为“无”。';
      saveCfg(all);
    });
    customInput.addEventListener('input', () => {
      rc.text = customInput.value;
      saveCfg(all);
    });

    const allBox = document.getElementById('jz-all-enabled');
    const syncAllBox = () => {
      allBox.checked = selectableCourses.length > 0 &&
        selectableCourses.every((c) => courseCfg(c, all).enabled);
    };
    allBox.addEventListener('change', () => {
      const target = allBox.checked;
      for (const c of selectableCourses) courseCfg(c, all).enabled = target;
      saveCfg(all);
      render();
    });

    panel.querySelectorAll('.jz-card').forEach((card) => {
      const key = card.getAttribute('data-key');
      const c = courses.find((x) => x.key === key);
      const cc = courseCfg(c, all);
      const enabled = card.querySelector('.jz-enabled');
      if (enabled) {
        enabled.addEventListener('change', (e) => {
          cc.enabled = e.target.checked; saveCfg(all); syncAllBox();
        });
      }
      card.querySelectorAll('select.jz-select').forEach((sel) => {
        sel.addEventListener('change', () => {
          cc.teachers[sel.getAttribute('data-teacher')] = sel.value; saveCfg(all);
        });
      });
    });

    panel.querySelectorAll('.jz-rollback').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const name = btn.getAttribute('data-teacher');
        const detailId = Number(btn.getAttribute('data-detailid'));
        const h = parseHash();
        try {
          assert(!!h && /^\d+$/.test(h.qid || '') && /^\d+$/.test(h.taskId || ''),
            '当前页面无法解析问卷/任务 ID');
          assert(Number.isInteger(detailId) && detailId > 0, '取消忽略失败：DetailId 非法');
          const rp = {
            TaskId: h.taskId,
            QuestionnaireId: h.qid,
            DetailId: detailId,
            EvaType: 'Final'
          };
          const res = await callApi(API.rollback, 'Mycos.JP.Questionnaire.AnswerRollback', null, rp);
          if (res !== true) throw new Error('取消忽略接口未返回 Value=true');
          headerCache = {};
          pendingPlan = null;
          render();
          toast('已取消忽略：' + name);
        } catch (e) { toast('取消忽略失败：' + e.message, true); }
      });
    });

    document.getElementById('jz-preview').addEventListener('click', async () => {
      try {
        if (pendingPlan) { openConfirmModal(); return; }
        saveCfg(all);
        pendingPlan = await buildPlan();
        const todo = pendingPlan.filter((p) => !p.skip);
        toast('提交计划已生成：' + todo.length + ' 位老师待提交，尚未发送任何提交请求');
        render();
        openConfirmModal();
      } catch (e) { toast(e.message, true); }
    });

  }

  ensureUI();
  if (/details/.test(location.hash)) render();
  window.addEventListener('hashchange', () => {
    syncFabVisibility();
    headerCache = {};
    allCoursesCache = null;
    if (parseHash()) setTimeout(render, 350);
  });
})();
