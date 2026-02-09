/**
 * Bliss Diary — AI 复盘处理器
 * 使用 Ali Abdaal 的高效能与幸福感理论 + 积极心理学视角，生成今日复盘
 * 需配置 OpenAI API Key 后使用真实 AI；未配置时回退到本地规则。
 */

(function (global) {
  const EMOTION_COPY = {
    疲劳: [
      '你今天已经非常努力，给自己一个温暖的休息。疲劳是你前进的证明！',
      '今天的辛劳和努力将为未来积累力量，休息吧，明天会更好。'
    ],
    焦虑: [
      '焦虑并非敌人，它提醒你要调整脚步，放松自己，你已经足够坚强。',
      '焦虑感是你关注未来的证明，深呼吸，面对挑战，你会找到解决之道。'
    ],
    快乐: [
      '今天你处于高光时刻，保持这份积极的能量，迎接明天的挑战！',
      '享受快乐的时刻，它是你努力的回报。继续保持这份好心情！'
    ],
    失落: [
      '每一次挫折都让你变得更强大，给自己一点时间，重新站起来继续前行。',
      '失败只是暂时的，未来的成功来自于今天的不懈努力。'
    ],
    自我肯定: [
      '你已经很棒！每一次的进步，都是你努力的见证。',
      '感谢自己每天的坚持，你比自己想象的更强大。'
    ],
    平静: [
      '平静是珍贵的礼物，愿你在这种状态里积蓄更多能量。',
      '今天的平和会为明天带来更清晰的思路。'
    ]
  };

  const EMOTION_KEYWORDS = {
    疲劳: ['累', '疲惫', '困', '辛苦', '忙', '熬夜', '没睡好', '精疲力尽', '好累'],
    焦虑: ['焦虑', '紧张', '担心', '害怕', '压力', '烦躁', '不安', '着急'],
    快乐: ['开心', '高兴', '快乐', '幸福', '满意', '棒', '顺利', '爽', '哈哈'],
    失落: ['失落', '难过', '沮丧', '失望', '失败', '搞砸', '后悔', '伤心'],
    自我肯定: ['做到了', '完成', '进步', '坚持', '努力'],
    平静: ['平静', '放松', '还好', '一般', '正常']
  };

  function detectEmotions(text) {
    if (!text || !text.trim()) return ['平静'];
    const t = text.toLowerCase();
    const found = [];
    for (const [emotion, keywords] of Object.entries(EMOTION_KEYWORDS)) {
      if (keywords.some(kw => t.includes(kw))) found.push(emotion);
    }
    return found.length ? found : ['平静'];
  }

  function pickCopy(emotion) {
    const list = EMOTION_COPY[emotion] || EMOTION_COPY['自我肯定'];
    return list[Math.floor(Math.random() * list.length)];
  }

  /** 简单去口语：嗯啊呃那个就是什么的 */
  function cleanFiller(text) {
    if (!text || !text.trim()) return '';
    return text
      .replace(/\s*[嗯啊呃哎哦唉]\s*/g, ' ')
      .replace(/\s*那个\s*/g, ' ')
      .replace(/\s*就是\s*/g, ' ')
      .replace(/\s*什么的\s*/g, ' ')
      .replace(/\s*然后\s*/g, '，')
      .replace(/\s*所以\s*/g, '。')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /** 从文本中拆成“关键事件”（按句号、换行、然后等拆分，取有内容的） */
  function extractEvents(cleaned) {
    if (!cleaned) return [];
    const raw = cleaned.split(/[。！？\n]+/).map(s => s.trim()).filter(Boolean);
    const seen = new Set();
    const events = [];
    for (const s of raw) {
      if (s.length < 2) continue;
      const key = s.slice(0, 30);
      if (seen.has(key)) continue;
      seen.add(key);
      events.push(s);
    }
    return events.slice(0, 8);
  }

  /** 从事件/全文里摘一句做“高光” */
  function pickHighlight(events, emotions) {
    if (events.length) {
      const positive = events.filter(e => 
        /完成|做到|顺利|开心|进步|坚持|成功|好|棒|满意/.test(e)
      );
      if (positive.length) return positive[0];
      return events[0];
    }
    return '今天你认真记录了这一刻，本身就是一个小高光。';
  }

  /** 从全文/事件里生成 3 条感恩 */
  function pickGratitude(events, emotions) {
    const defaults = [
      '感谢自己愿意花时间复盘今天',
      '感谢拥有记录与反思的能力',
      '感谢这一刻的平静与安全'
    ];
    const fromText = [];
    const all = events.join(' ');
    if (/\家人|爸妈|父母|朋友|同事|伴侣|孩子/.test(all)) fromText.push('感谢身边人的陪伴与支持');
    if (/\健康|身体|休息/.test(all)) fromText.push('感谢身体的付出与健康');
    if (/\工作|学习|进步|完成/.test(all)) fromText.push('感谢今天的努力与成长');
    while (fromText.length < 3) fromText.push(defaults[fromText.length % defaults.length]);
    return fromText.slice(0, 3);
  }

  /** 认知升级：从事件或情绪总结一句 */
  function pickLearning(events, emotions) {
    if (events.length) {
      const last = events[events.length - 1];
      if (last.length > 5) return '从今天的经历中，我更加意识到记录与反思带来的清晰感。';
    }
    return '每一天的经历都在帮助我成为更好的自己。';
  }

  /** 明日 1%：根据情绪给一个小建议 */
  function pickTomorrowAction(emotions) {
    const tips = {
      疲劳: '明天可以提前 15 分钟休息，或做一次简短拉伸，给身体一点恢复时间。',
      焦虑: '明天可以抽出 5 分钟做深呼吸或写三条「可控的事」，把注意力拉回当下。',
      快乐: '明天继续保持今天做得好的一个小习惯，让它更稳定。',
      失落: '明天只设定一个很小的目标（比如只做 10 分钟），完成它就是一种恢复。',
      自我肯定: '明天在现有基础上，选一件事再做好 1%，比如多专注 10 分钟。',
      平静: '明天可以保持今天的节奏，并尝试在一个小细节上多做 1% 的用心。'
    };
    const primary = emotions[0] || '平静';
    return tips[primary] || tips['平静'];
  }

  /**
   * 调用 DeepSeek（或兼容接口），基于 Ali Abdaal 的高效能与幸福感理论 + 积极心理学 生成复盘
   * @param {string} apiBaseUrl - 可选，不填则用 https://api.deepseek.com
   */
  function callOpenAI(rawText, userName, apiKey, apiBaseUrl) {
    const base = (apiBaseUrl && typeof apiBaseUrl === 'string')
      ? apiBaseUrl.trim().replace(/\/$/, '')
      : 'https://api.deepseek.com';
    const url = base + '/v1/chat/completions';
    const prompt = `你是 Bliss Diary 的 AI 伙伴，运用 Ali Abdaal 的「Feel Good Productivity」与幸福感理论，以及积极心理学视角，帮助用户复盘日记。

请严格遵循以下理论框架：
- **Ali Abdaal**：Feel Good Productivity（感觉好才能做得更好）、1% 改进法则、休息也是生产力、在过程中找到快乐、系统优于目标、幸福是可以练习的技能
- **积极心理学**：感恩练习、优势视角、负面情绪重构、成长型思维、PERMA（积极情绪/投入/关系/意义/成就）、自我同情

用户【${(userName || '我').replace(/"/g, '')}】今天的日记原文如下：
"""
${(rawText || '').trim().slice(0, 3000)}
"""

请输出一个 JSON 对象（不要包含其他文字或 markdown 标记），字段如下：
{
  "keyEvents": ["事件1", "事件2", ...],
  "emotionLabels": ["情绪1", "情绪2"],
  "emotionReframe": "用温暖、理智且鼓励的语气重构负面情绪，结合积极心理学视角。若今天很累，说明这是为了什么而努力；若犯错，提炼经验教训。",
  "highlights": ["今日高光1", "今日高光2"],
  "gratitude": ["感恩1", "感恩2", "感恩3"],
  "learning": "认知升级：我今天学到了什么？或有什么新感悟？结合 Ali Abdaal 的系统思维与成长视角。",
  "tomorrowAction": "明日 1% 改进：基于今天不足，给出一个明天可以改进 1% 的具体、可执行的微小行动建议。"
}

要求：
1. keyEvents：去除口语废话，梳理成条理清晰的关键事件，每条简洁。
2. emotionReframe：语气温暖、理智、有鼓励性，用积极心理学重构。
3. highlights：哪怕是极小的事也要找值得庆祝的点，Ali Abdaal 强调小赢（small wins）。
4. gratitude：基于日记内容挖掘 3 件值得感恩的小事，由内而外的幸福感。
5. learning：真实的认知升级或新感悟，避免空泛。
6. tomorrowAction：必须具体可执行，体现 1% 法则。`;

    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey.trim()
      },
      body: JSON.stringify({
        model: base.indexOf('deepseek') !== -1 ? 'deepseek-chat' : 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1500
      })
    })
      .then(res => {
        return res.json().then(data => {
          if (!res.ok) {
            const msg = (data && data.error && data.error.message) ? data.error.message : ('HTTP ' + res.status);
            throw new Error(msg);
          }
          return data;
        });
      })
      .then(data => {
        const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (!content) throw new Error('API 返回为空');
        const jsonStr = content.replace(/^```\w*\n?|\n?```$/g, '').trim();
        return JSON.parse(jsonStr);
      })
      .then(parsed => {
        const ensureArray = (v, def) => Array.isArray(v) ? v : (v ? [String(v)] : def);
        const ensureString = (v, def) => (v != null && v !== '') ? String(v) : def;
        return {
          date: new Date().toISOString().slice(0, 10),
          keyEvents: ensureArray(parsed.keyEvents, ['今日没有记录具体事件。']),
          emotionLabels: ensureArray(parsed.emotionLabels, ['平静']),
          emotionReframe: ensureString(parsed.emotionReframe, '今天你愿意记录，本身就是一种成长。'),
          highlights: ensureArray(parsed.highlights, ['今天你认真复盘了这一刻。']),
          gratitude: ensureArray(parsed.gratitude, []).slice(0, 3),
          learning: ensureString(parsed.learning, '每一天的经历都在帮助我成为更好的自己。'),
          tomorrowAction: ensureString(parsed.tomorrowAction, '明天可以保持今天的节奏，在一个小细节上多做 1% 的用心。'),
          rawText: rawText
        };
      });
  }

  /**
   * 主入口：将语音转写文本加工成复盘结构
   * @param {string} rawText - 语音识别或录入的原始文本
   * @param {string} userName - 用户名
   * @param {string} [apiKey] - OpenAI API Key，配置后使用 AI 生成（Ali Abdaal + 积极心理学）；未配置则用本地规则
   * @returns {Promise<RecapResult>}
   */
  function processVoiceToRecap(rawText, userName, apiKey, apiBaseUrl) {
    if (apiKey && typeof apiKey === 'string' && apiKey.trim()) {
      return callOpenAI(rawText, userName, apiKey, apiBaseUrl).catch(err => {
        console.warn('BlissDiary AI call failed, fallback to local:', err);
        throw err;
      });
    }
    return Promise.resolve(processLocal(rawText, userName));
  }

  function processLocal(rawText, userName) {
    const cleaned = cleanFiller(rawText);
    const events = extractEvents(cleaned);
    const emotions = detectEmotions(cleaned);

    const emotionCopy = emotions.map(e => pickCopy(e)).filter(Boolean);
    const emotionBlock = emotionCopy.length ? emotionCopy.join(' ') : pickCopy('自我肯定');

    const highlights = [pickHighlight(events, emotions)];
    const gratitude = pickGratitude(events, emotions);
    const learning = pickLearning(events, emotions);
    const tomorrow = pickTomorrowAction(emotions);

    return {
      date: new Date().toISOString().slice(0, 10),
      keyEvents: events.length ? events : (cleaned ? [cleaned.slice(0, 200)] : ['今天没有记录具体事件，但你来记录本身就是一种成长。']),
      emotionLabels: emotions,
      emotionReframe: emotionBlock,
      highlights,
      gratitude,
      learning,
      tomorrowAction: tomorrow,
      rawText: rawText
    };
  }

  global.BlissDiaryAI = {
    processVoiceToRecap,
    detectEmotions,
    EMOTION_COPY,
    cleanFiller,
    extractEvents
  };
})(typeof window !== 'undefined' ? window : this);
