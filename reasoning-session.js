const reasoningSessions = (() => {
  let sequence = 0;
  function create(kind, random=Math.random){
    return {
      id: Date.now().toString(36) + "-" + (++sequence) + "-" + Math.floor(random() * 1e9).toString(36), kind,
      questions: reasoningBank.deck(kind, 20, random), index: 0,
      responses: [], selected: reasoningBank.defaultSelection(kind), elapsedMs: 0
    };
  }
  function revealed(session){ return session.index < 20 && session.responses.length > session.index; }
  function finished(session){ return session.index >= session.questions.length; }
  function submit(session, selected, ms){
    if(finished(session) || revealed(session) || !Number.isFinite(ms) || ms < 0) return null;
    const question = session.questions[session.index];
    const result = reasoningBank.grade(question, selected);
    if(!result) return null;
    const response = { selected, ms, ...result };
    session.responses.push(response);
    session.selected = selected;
    session.elapsedMs = 0;
    return response;
  }
  function next(session){
    if(!revealed(session)) return false;
    session.index++;
    session.selected = reasoningBank.defaultSelection(session.kind);
    session.elapsedMs = 0;
    return true;
  }
  function metrics(session){
    const attempts = session.responses.length;
    let correct = 0, timeMs = 0, streak = 0, bestStreak = 0;
    for(const response of session.responses){
      correct += Number(response.correct);
      timeMs += response.ms;
      streak = response.correct ? streak + 1 : 0;
      bestStreak = Math.max(bestStreak, streak);
    }
    return { attempts, correct, timeMs, accuracy: attempts ? 100 * correct / attempts : null, averageMs: attempts ? timeMs / attempts : null, streak, bestStreak };
  }
  function pack(session){
    if(!session) return null;
    return {
      id: session.id, kind: session.kind, index: session.index,
      selected: session.kind === "numerical" && !reasoningBank.validSelection(session.questions[Math.min(session.index, 19)], session.selected) ? "" : session.selected,
      elapsedMs: session.elapsedMs,
      questions: session.questions.map(question => ({ id: question.id, choices: question.choices.map(choice => choice.id) })),
      responses: session.responses.map(({ selected, ms }) => ({ selected, ms }))
    };
  }
  function restore(saved, kind){
    if(!reasoningBank.kinds.includes(kind)) return null;
    if(!saved || saved.kind !== kind || typeof saved.id !== "string" || saved.id.length > 80) return null;
    if(!Array.isArray(saved.questions) || saved.questions.length !== 20 || !Array.isArray(saved.responses) || saved.responses.length > 20) return null;
    if(saved.questions.some(item => !item || typeof item.id !== "string" || !Array.isArray(item.choices)) || saved.responses.some(item => !item || typeof item !== "object")) return null;
    if(!Number.isInteger(saved.index) || saved.index < 0 || saved.index > 20) return null;
    if(saved.responses.length !== saved.index && !(saved.index < 20 && saved.responses.length === saved.index + 1)) return null;
    const questions = saved.questions.map(item => reasoningBank.question(item.id, kind === "language" || kind === "formula" ? item.choices : null));
    if(questions.some((question, index) => !question || question.kind !== kind || question.id !== saved.questions[index].id) || new Set(questions.map(question => question.id)).size !== 20) return null;
    const session = { id: saved.id, kind, questions, index: 0, responses: [], selected: reasoningBank.defaultSelection(kind), elapsedMs: 0 };
    for(const response of saved.responses){
      if(!submit(session, response.selected, response.ms)) return null;
      if(session.responses.length <= saved.index) next(session);
    }
    if(session.index !== saved.index) return null;
    if(revealed(session)) session.selected = session.responses[session.index].selected;
    else if(!finished(session)){
      const selection = saved.selected;
      if(selection !== reasoningBank.defaultSelection(kind) && !reasoningBank.validSelection(questions[session.index], selection)) return null;
      session.selected = selection;
      session.elapsedMs = Number.isFinite(saved.elapsedMs) && saved.elapsedMs >= 0 ? saved.elapsedMs : 0;
    }
    return session;
  }
  return { create, submit, next, metrics, pack, restore, revealed, finished };
})();
