const focusStatistics = (() => {
  const batchSize = 5;
  const maxGroups = 40;
  const maxFacts = 200;
  const maxSamples = 200;

  function create(){
    return { version: 1, sensitivity: 1.5, groups: {} };
  }

  function restore(raw){
    try{
      const data = JSON.parse(raw);
      if(data?.version !== 1 || !data.groups || Array.isArray(data.groups)) return create();
      if(![1, 1.5, 2].includes(data.sensitivity)) return create();
      if(Object.keys(data.groups).length > maxGroups) return create();
      for(const group of Object.values(data.groups)){
        if(!group || typeof group.mode !== "string" || typeof group.label !== "string" || !Number.isFinite(group.lastSeen)) return create();
        if(!group.settings || typeof group.settings !== "object" || Array.isArray(group.settings)) return create();
        if(!group.facts || typeof group.facts !== "object" || Array.isArray(group.facts) || !Array.isArray(group.samples)) return create();
        if(Object.keys(group.facts).length > maxFacts || group.samples.length > maxSamples) return create();
        for(const sample of group.samples){
          if(typeof sample.key !== "string" || !Number.isFinite(sample.ms) || sample.ms <= 0 || typeof sample.correct !== "boolean") return create();
        }
        for(const fact of Object.values(group.facts)){
          if(!Array.isArray(fact.numbers) || fact.numbers.length < 1 || fact.numbers.length > 3) return create();
          if(!fact.numbers.every(n => Number.isFinite(n) || n === "division")) return create();
          if(typeof fact.label !== "string" || typeof fact.answer !== "string") return create();
          if(!Number.isInteger(fact.total) || fact.total < 1 || !Number.isFinite(fact.lastSeen)) return create();
          if(!Array.isArray(fact.pending) || fact.pending.length >= batchSize) return create();
          if(!Array.isArray(fact.reviewed) || ![0, batchSize].includes(fact.reviewed.length)) return create();
          if(![...fact.pending, ...fact.reviewed].every(s => Number.isFinite(s.ms) && s.ms > 0 && typeof s.correct === "boolean")) return create();
          if(fact.total % batchSize !== fact.pending.length) return create();
          if(fact.assessment){
            const result = fact.assessment;
            if(!Number.isFinite(result.mean) || result.mean <= 0 || !Number.isInteger(result.wrong) || result.wrong < 0 || result.wrong > 5) return create();
            if(typeof result.slow !== "boolean" || typeof result.mistakes !== "boolean" || !Number.isFinite(result.extraMs)) return create();
            if(result.baseline && (!Number.isFinite(result.baseline.mean) || result.baseline.mean <= 0 || !Number.isFinite(result.baseline.deviation))) return create();
          }
        }
      }
      return data;
    }
    catch(error){ return create(); }
  }

  function average(values){
    return values.reduce((total, value) => total + value, 0) / values.length;
  }

  function baseline(group, key){
    const samples = group.samples.filter(sample => sample.key !== key && sample.correct);
    if(samples.length < 10 || new Set(samples.map(sample => sample.key)).size < 3) return null;
    const mean = average(samples.map(sample => sample.ms));
    const variance = samples.reduce((sum, sample) => sum + (sample.ms - mean) ** 2, 0) / (samples.length - 1);
    return { mean, deviation: Math.sqrt(variance), count: samples.length };
  }

  function assess(group, key, sensitivity){
    const fact = group.facts[key];
    if(fact.reviewed.length !== batchSize) return;
    const comparison = baseline(group, key);
    const mean = average(fact.reviewed.map(sample => sample.ms));
    const wrong = fact.reviewed.filter(sample => !sample.correct).length;
    const slow = comparison !== null && mean > comparison.mean + Math.max(300, sensitivity * comparison.deviation);
    fact.assessment = {
      mean, wrong, baseline: comparison,
      slow, mistakes: wrong >= 2,
      extraMs: comparison ? Math.max(0, mean - comparison.mean) * batchSize : 0,
      reviewedAt: fact.lastSeen
    };
  }

  function record(state, attempt){
    if(!Number.isFinite(attempt.ms) || attempt.ms <= 0 || typeof attempt.correct !== "boolean") return false;
    const signature = JSON.stringify([attempt.mode, attempt.settings]);
    if(!state.groups[signature]){
      if(Object.keys(state.groups).length >= maxGroups){
        const oldest = Object.keys(state.groups).sort((a, b) => state.groups[a].lastSeen - state.groups[b].lastSeen)[0];
        delete state.groups[oldest];
      }
      state.groups[signature] = { mode: attempt.mode, settings: attempt.settings, label: attempt.section, facts: {}, samples: [], lastSeen: attempt.now };
    }
    const group = state.groups[signature];
    const key = JSON.stringify(attempt.numbers);
    if(!group.facts[key]){
      if(Object.keys(group.facts).length >= maxFacts){
        const oldest = Object.keys(group.facts).sort((a, b) => group.facts[a].lastSeen - group.facts[b].lastSeen)[0];
        delete group.facts[oldest];
        group.samples = group.samples.filter(sample => sample.key !== oldest);
      }
      group.facts[key] = { numbers: [...attempt.numbers], label: attempt.label, answer: attempt.answer, total: 0, pending: [], reviewed: [], assessment: null, lastSeen: attempt.now };
    }
    const fact = group.facts[key];
    group.lastSeen = attempt.now;
    fact.lastSeen = attempt.now;
    fact.total++;
    fact.pending.push({ ms: attempt.ms, correct: attempt.correct });
    group.samples.push({ key, ms: attempt.ms, correct: attempt.correct });
    group.samples = group.samples.slice(-maxSamples);
    if(fact.pending.length === batchSize){
      fact.reviewed = fact.pending;
      fact.pending = [];
      assess(group, key, state.sensitivity);
    }
    // A first batch can wait for enough other calculations to establish a baseline.
    for(const otherKey of Object.keys(group.facts)){
      const other = group.facts[otherKey];
      if(other.reviewed.length === batchSize && !other.assessment?.baseline){
        assess(group, otherKey, state.sensitivity);
      }
    }
    return true;
  }

  function setSensitivity(state, value){
    if(![1, 1.5, 2].includes(value)) return;
    state.sensitivity = value;
    for(const group of Object.values(state.groups)){
      for(const key of Object.keys(group.facts)) assess(group, key, value);
    }
  }

  function rows(state, flaggedOnly=false){
    const result = [];
    for(const [groupId, group] of Object.entries(state.groups)){
      for(const [key, fact] of Object.entries(group.facts)){
        const flagged = fact.assessment?.slow || fact.assessment?.mistakes;
        if(flaggedOnly && !flagged) continue;
        result.push({ groupId, key, group, fact, flagged: Boolean(flagged) });
      }
    }
    return result.sort((a, b) => {
      const impact = row => (row.fact.assessment?.extraMs || 0) + (row.fact.assessment?.wrong || 0) * (row.fact.assessment?.baseline?.mean || 1000);
      return impact(b) - impact(a) || b.fact.lastSeen - a.fact.lastSeen;
    });
  }

  return { create, restore, record, rows, setSensitivity, batchSize };
})();
