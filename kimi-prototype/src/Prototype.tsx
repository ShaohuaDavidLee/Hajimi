import {
  ArrowLeftIcon,
  CaretDownIcon,
  ChatBubbleIcon,
  CheckCircledIcon,
  ChevronRightIcon,
  Cross2Icon,
  DotsHorizontalIcon,
  KeyboardIcon,
  LockClosedIcon,
  MagicWandIcon,
  Pencil1Icon,
  PersonIcon,
  PlayIcon,
  ReloadIcon,
  SpeakerLoudIcon,
} from "@radix-ui/react-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { BottomSheet, KeyboardInput, MobileScroll, useKeyboard } from "./mobile";

type MemberId = "dad" | "mom" | "son" | "daughter";
type CharacterId = "david" | "goliath" | "saul" | "moses";
type Screen = "home" | "recommend" | "chat" | "mine";

type Member = {
  id: MemberId;
  name: string;
  short: string;
  detail: string;
  difficulty: string;
  sprite: string;
};

type Character = {
  id: CharacterId;
  name: string;
  angle: string;
  sprite: string;
  duration: string;
};

const members: Member[] = [
  { id: "dad", name: "爸爸", short: "爸", detail: "成人进阶 · 本机默认", difficulty: "成人进阶", sprite: "0% 0%" },
  { id: "mom", name: "妈妈", short: "妈", detail: "成人启口练习", difficulty: "成人启口", sprite: "100% 0%" },
  { id: "son", name: "哥哥", short: "哥", detail: "10岁 · 游戏和侦探", difficulty: "少年任务", sprite: "0% 100%" },
  { id: "daughter", name: "妹妹", short: "妹", detail: "7岁 · 简单慢速", difficulty: "少儿启蒙", sprite: "100% 100%" },
];

const characters: Character[] = [
  { id: "david", name: "大卫", angle: "我其实也害怕过", sprite: "0% 0%", duration: "0:12" },
  { id: "goliath", name: "歌利亚", angle: "为什么所有人都怕我？", sprite: "100% 0%", duration: "0:10" },
  { id: "saul", name: "扫罗", angle: "作为国王，我当时很犹豫", sprite: "0% 100%", duration: "0:14" },
  { id: "moses", name: "摩西", angle: "我们上次聊到这里", sprite: "100% 100%", duration: "0:09" },
];

const difficultyCopy: Record<MemberId, { english: string; chinese: string; suggestion: string }> = {
  dad: {
    english: "I was scared too. But I chose to be brave. What would you do?",
    chinese: "我也害怕，但我选择勇敢。你会怎么做？",
    suggestion: "I would stay calm and make a plan.",
  },
  mom: {
    english: "Courage does not mean feeling fearless. When would you like to speak up?",
    chinese: "勇敢不等于毫无惧怕。你想在什么时候勇敢表达？",
    suggestion: "I would like to speak up with kindness.",
  },
  son: {
    english: "I chose five stones for my mission. What gear would you take?",
    chinese: "我为任务选择了五块石头。你会带什么装备？",
    suggestion: "I would take a shield and make a plan.",
  },
  daughter: {
    english: "I was small, but I was brave. Are you brave?",
    chinese: "我个子小，但我很勇敢。你勇敢吗？",
    suggestion: "Yes, I am brave!",
  },
};

function MemberAvatar({ member, size = 48, selected = false }: { member: Member; size?: number; selected?: boolean }) {
  return (
    <span
      className={`avatar avatar-member${selected ? " is-selected" : ""}`}
      role="img"
      aria-label={member.name}
      style={{
        width: size,
        height: size,
        backgroundImage: "url('/assets/family-sprite.png')",
        backgroundPosition: member.sprite,
      }}
    />
  );
}

function CharacterAvatar({ character, size = 54 }: { character: Character; size?: number }) {
  return (
    <span
      className="avatar avatar-character"
      role="img"
      aria-label={character.name}
      style={{
        width: size,
        height: size,
        backgroundImage: "url('/assets/characters-sprite.png')",
        backgroundPosition: character.sprite,
      }}
    />
  );
}

function Waveform({ bars = 12 }: { bars?: number }) {
  return (
    <span className="waveform" aria-hidden="true">
      {Array.from({ length: bars }, (_, index) => (
        <i key={index} style={{ height: `${6 + ((index * 7) % 15)}px` }} />
      ))}
    </span>
  );
}

function BottomNav({ active, onChange }: { active: "talk" | "mine"; onChange: (next: "talk" | "mine") => void }) {
  return (
    <nav className="bottom-nav" aria-label="主导航">
      <button className={active === "talk" ? "active" : ""} onClick={() => onChange("talk")}>
        <ChatBubbleIcon />
        <span>对讲</span>
      </button>
      <button className={active === "mine" ? "active" : ""} onClick={() => onChange("mine")}>
        <PersonIcon />
        <span>我的</span>
      </button>
    </nav>
  );
}

export default function Prototype() {
  const [screen, setScreen] = useState<Screen>("home");
  const [memberId, setMemberId] = useState<MemberId>("dad");
  const [characterId, setCharacterId] = useState<CharacterId>("david");
  const [memberSheet, setMemberSheet] = useState(false);
  const [textSheet, setTextSheet] = useState(false);
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);
  const [showChinese, setShowChinese] = useState(true);
  const [showReplyHelp, setShowReplyHelp] = useState(false);
  const [sentReply, setSentReply] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [typedSource, setTypedSource] = useState("我们刚读了大卫打败歌利亚的故事");
  const recordingStarted = useRef(0);
  const keyboard = useKeyboard();

  const member = useMemo(() => members.find((item) => item.id === memberId) ?? members[0], [memberId]);
  const character = useMemo(() => characters.find((item) => item.id === characterId) ?? characters[0], [characterId]);
  const copy = difficultyCopy[memberId];

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      setRecordSeconds(Math.min(45, Math.floor((Date.now() - recordingStarted.current) / 1000)));
    }, 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1700);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const beginRecord = () => {
    if (processing) return;
    recordingStarted.current = Date.now();
    setRecordSeconds(0);
    setRecording(true);
  };

  const finishRecord = () => {
    if (!recording) return;
    const elapsed = Date.now() - recordingStarted.current;
    setRecording(false);
    if (elapsed < 450) {
      setToast("时间有点短，再说一次吧");
      return;
    }
    if (screen === "chat") {
      setSentReply(true);
      setThinking(true);
      window.setTimeout(() => setThinking(false), 2400);
      return;
    }
    setProcessing(true);
    window.setTimeout(() => {
      setProcessing(false);
      setScreen("recommend");
    }, 1150);
  };

  const chooseCharacter = (id: CharacterId) => {
    setCharacterId(id);
    setSentReply(false);
    setThinking(false);
    setScreen("chat");
  };

  const play = (id: string) => {
    setPlaying(id);
    window.setTimeout(() => setPlaying(null), 1400);
  };

  const switchTab = (tab: "talk" | "mine") => {
    keyboard.hide();
    setTextSheet(false);
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setScreen(tab === "talk" ? "home" : "mine");
  };

  const renderHome = () => (
    <div className="screen-shell home-shell" data-testid="home-screen">
      <MobileScroll className="app-scroll">
        <main className="home-content">
          <header className="brand-row">
            <h1>基米英语对讲机</h1>
            <button className="circle-icon-button" aria-label="更多"><DotsHorizontalIcon /></button>
          </header>

          <section className="identity-strip" aria-label="当前家庭成员">
            <button className="identity-label" onClick={() => setMemberSheet(true)}>
              <PersonIcon />
              <span>现在是</span>
              <strong>{member.name}</strong>
              <CaretDownIcon />
            </button>
            <div className="identity-avatars">
              {members.map((item) => (
                <button key={item.id} aria-label={`切换到${item.name}`} onClick={() => setMemberId(item.id)}>
                  <MemberAvatar member={item} size={item.id === memberId ? 58 : 45} selected={item.id === memberId} />
                </button>
              ))}
            </div>
          </section>

          <section className="voice-hero">
            <h2>最近读了或听了什么？</h2>
            <p>说说刚读了什么，我来找故事里的人</p>
            <button
              className={`record-pill${recording ? " recording" : ""}${processing ? " processing" : ""}`}
              onPointerDown={beginRecord}
              onPointerUp={finishRecord}
              onPointerCancel={finishRecord}
              onClick={() => {
                if (processing) return;
                setToast(null);
                setProcessing(true);
                window.setTimeout(() => {
                  setProcessing(false);
                  setScreen("recommend");
                }, 850);
              }}
              aria-label="按住说"
            >
              {processing ? <ReloadIcon className="spin" /> : <SpeakerLoudIcon />}
              <Waveform bars={recording ? 16 : 9} />
              <strong>{processing ? "正在找故事里的人…" : recording ? `松开发送 · ${recordSeconds}s` : "按住说"}</strong>
            </button>
            <button className="text-entry" onClick={() => setTextSheet(true)}><Pencil1Icon />也可以打字</button>
          </section>

          <section className="recent-section">
            <div className="section-heading">
              <h2>最近的对讲</h2>
              <button onClick={() => setToast("人物通讯录将在下一轮补齐")}>全部</button>
            </div>
              <button className="recent-row" onClick={() => chooseCharacter("david")}>
              <CharacterAvatar character={characters[0]} size={58} />
              <span className="recent-copy"><strong>大卫</strong><em><PlayIcon />给你留了一条 0:12</em></span>
              <span className="unread-dot" />
              <ChevronRightIcon />
            </button>
              <button className="recent-row" onClick={() => chooseCharacter("moses")}>
              <CharacterAvatar character={characters[3]} size={58} />
              <span className="recent-copy"><strong>摩西</strong><small>上次聊到这里…</small></span>
              <time>2天前</time>
              <ChevronRightIcon />
            </button>
              <button className="recent-row" onClick={() => chooseCharacter("saul")}>
              <CharacterAvatar character={characters[2]} size={58} />
              <span className="recent-copy"><strong>扫罗</strong><small>上次聊到这里…</small></span>
              <time>5天前</time>
              <ChevronRightIcon />
            </button>
          </section>
        </main>
      </MobileScroll>
      <BottomNav active="talk" onChange={switchTab} />
    </div>
  );

  const renderRecommend = () => (
    <div className="screen-shell sub-screen" data-testid="recommend-screen">
      <header className="sub-header">
        <button aria-label="返回" onClick={() => setScreen("home")}><ArrowLeftIcon /></button>
        <h1>我找到了</h1>
        <span />
      </header>
      <MobileScroll className="app-scroll sub-scroll">
        <main className="recommend-content">
          <div className="heard-card"><ChatBubbleIcon /><span>你刚才说：</span><strong>我们读了大卫打败歌利亚</strong></div>
          <section className="story-summary">
            <CharacterAvatar character={characters[0]} size={82} />
            <div><h2>大卫和歌利亚</h2><p>少年大卫接受了歌利亚的挑战</p></div>
          </section>
          <section className="recommend-list">
            <h2>想和谁聊？</h2>
            <p>选择后，他会先给{member.name}留一条英语语音</p>
            {characters.slice(0, 3).map((item, index) => (
              <button className="character-row" key={item.id} onClick={() => chooseCharacter(item.id)}>
                <CharacterAvatar character={item} size={70} />
                <span><strong>{item.name}{index === 0 ? <em>最适合聊</em> : null}</strong><small>{item.angle}</small></span>
                <b>让他给我留言</b><ChevronRightIcon />
              </button>
            ))}
          </section>
          <footer className="source-note"><MagicWandIcon />将按{member.name}的{member.difficulty}难度准备 · 可稍后调整<br /><LockClosedIcon />基于你提到的故事生成 · AI角色演绎</footer>
        </main>
      </MobileScroll>
    </div>
  );

  const renderChat = () => (
    <div className="screen-shell sub-screen chat-shell" data-testid="chat-screen">
      <header className="chat-header">
        <button aria-label="返回" onClick={() => setScreen("home")}><ArrowLeftIcon /></button>
        <CharacterAvatar character={character} size={45} />
        <div><h1>{character.name}</h1><p>基于《大卫和歌利亚》</p></div>
      </header>
      <MobileScroll className="app-scroll chat-scroll">
        <main className="chat-content">
          <button className="ai-disclosure" onClick={() => setToast("对话基于故事资料生成，不是原文")}>AI角色演绎，并非人物真实原话<ChevronRightIcon /></button>
          <div className="message incoming">
            <CharacterAvatar character={character} size={43} />
            <div className="message-stack">
              <small>{character.name}给你留了一条消息</small>
              <button className={`voice-bubble${playing === "incoming" ? " playing" : ""}`} onClick={() => play("incoming")}>
                {playing === "incoming" ? <SpeakerLoudIcon /> : <PlayIcon />}<Waveform /><b>{character.duration}</b>
              </button>
              <div className="message-actions">
                <button onClick={() => setShowTranscript(!showTranscript)}>看文字</button>
                <button onClick={() => setToast("已切换为 0.8 倍慢速")}>慢一点</button>
                <button onClick={() => { setShowTranscript(true); setShowChinese(!showChinese); }}>中文意思</button>
                <button onClick={() => setShowReplyHelp(!showReplyHelp)}>怎么回</button>
              </div>
              {showTranscript ? <div className="transcript"><strong>{copy.english}</strong>{showChinese ? <p>{copy.chinese}</p> : null}</div> : null}
              {showReplyHelp ? <div className="reply-help"><MagicWandIcon />试试说：<b>{copy.suggestion}</b></div> : null}
            </div>
          </div>
          {sentReply ? (
            <>
              <div className="message outgoing">
                <div className="message-stack"><button className="voice-bubble user-voice" onClick={() => play("outgoing")}><PlayIcon /><Waveform /><b>0:07</b></button></div>
                <MemberAvatar member={member} size={43} />
              </div>
              <div className="gentle-correction"><MagicWandIcon /><span>更自然一点：<b>{copy.suggestion}</b></span></div>
              {thinking ? <div className="thinking"><CharacterAvatar character={character} size={40} /><span><i /><i /><i />{character.name}正在想一想…</span></div> : <div className="delivered"><CheckCircledIcon />回复会作为一条新留言送达</div>}
            </>
          ) : null}
        </main>
      </MobileScroll>
      <div className="chat-composer">
        <p>不用马上回答，想好了再说</p>
        <button className="keyboard-button" onClick={() => setTextSheet(true)} aria-label="切换键盘"><KeyboardIcon /></button>
        <button className={`hold-to-talk${recording ? " recording" : ""}`} onPointerDown={beginRecord} onPointerUp={finishRecord} onPointerCancel={finishRecord}>
          <SpeakerLoudIcon />{recording ? `松开发送 · ${recordSeconds}s` : "按住说话"}
        </button>
      </div>
    </div>
  );

  const renderMine = () => (
    <div className="screen-shell mine-shell" data-testid="mine-screen">
      <MobileScroll className="app-scroll">
        <main className="mine-content">
          <header className="brand-row"><h1>我的</h1><button className="circle-icon-button"><DotsHorizontalIcon /></button></header>
          <p className="eyebrow">这个家庭</p>
          <section className="family-summary">
            <div className="family-cluster">{members.map((item) => <MemberAvatar key={item.id} member={item} size={49} />)}</div>
            <div><h2>基米一家</h2><p>2个微信 · 4位家庭成员</p><button onClick={() => setToast("已生成家庭邀请链接")}>邀请另一个微信加入</button><small>孩子无需微信账号；两位家长共同管理</small></div>
          </section>
          <section className="settings-section">
            <div className="section-heading"><h2>家庭成员</h2><button onClick={() => setToast("进入家庭成员管理")}>调整</button></div>
            {members.map((item) => <button className="setting-member-row" key={item.id} onClick={() => { setMemberId(item.id); setMemberSheet(true); }}><MemberAvatar member={item} size={48} /><span><strong>{item.name}</strong><small>{item.detail}</small></span><ChevronRightIcon /></button>)}
          </section>
          <section className="settings-section compact-settings">
            <h2>使用设置</h2>
            <button onClick={() => setMemberSheet(true)}><PersonIcon /><span>本机默认身份</span><b>{member.name}</b><ChevronRightIcon /></button>
            <button onClick={() => setToast("儿童档案由家长共同管理")}><LockClosedIcon /><span>儿童与隐私</span><ChevronRightIcon /></button>
            <button onClick={() => setToast(`${member.name}当前为${member.difficulty}难度`)}><SpeakerLoudIcon /><span>声音与英语难度</span><ChevronRightIcon /></button>
            <h2>数据</h2>
            <button onClick={() => setToast("这里可以查看或删除对话记录")}><ReloadIcon /><span>对话记录与删除</span><ChevronRightIcon /></button>
          </section>
        </main>
      </MobileScroll>
      <BottomNav active="mine" onChange={switchTab} />
    </div>
  );

  return (
    <>
      {screen === "home" ? renderHome() : null}
      {screen === "recommend" ? renderRecommend() : null}
      {screen === "chat" ? renderChat() : null}
      {screen === "mine" ? renderMine() : null}

      <BottomSheet open={memberSheet} onOpenChange={setMemberSheet} title="现在是谁？" description="切换后，对讲记录和英语难度也会一起切换" snap={0.67}>
        <div className="member-sheet-list">
          {members.map((item) => (
            <button key={item.id} className={item.id === memberId ? "current" : ""} onClick={() => { setMemberId(item.id); setMemberSheet(false); setToast(`已切换为${item.name}`); }}>
              <MemberAvatar member={item} size={52} selected={item.id === memberId} />
              <span><strong>{item.name}{item.id === memberId ? <em>当前</em> : null}</strong><small>{item.detail}</small></span>
              {item.id === memberId ? <CheckCircledIcon /> : <span className="radio" />}
            </button>
          ))}
          <button className="manage-family" onClick={() => { setMemberSheet(false); setScreen("mine"); }}><PersonIcon /><span><strong>管理家庭成员</strong><small>孩子不需要微信账号</small></span><ChevronRightIcon /></button>
        </div>
      </BottomSheet>

      <BottomSheet open={textSheet} onOpenChange={setTextSheet} title={screen === "chat" ? "打字回复" : "告诉我最近读了什么"} description="不需要书名或章节，说清人物或情节也可以" snap={0.42}>
        <form className="text-sheet" onSubmit={(event) => { event.preventDefault(); keyboard.hide(); setTextSheet(false); if (screen === "chat") { setSentReply(true); setThinking(true); window.setTimeout(() => setThinking(false), 2200); } else { setProcessing(true); window.setTimeout(() => { setProcessing(false); setScreen("recommend"); }, 900); } }}>
          <KeyboardInput value={typedSource} onChange={(event) => setTypedSource(event.target.value)} onBlur={() => keyboard.hide()} aria-label="输入内容" />
          <button type="submit">发送</button>
        </form>
      </BottomSheet>

      {toast ? <div className="toast" role="status">{toast}<button aria-label="关闭" onClick={() => setToast(null)}><Cross2Icon /></button></div> : null}
    </>
  );
}
