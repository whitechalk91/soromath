const reasoningBank = (() => {
  const contexts = [
    { a: "Plumbing", b: "Gas" }, { a: "First aid", b: "Fire safety" },
    { a: "Electrical", b: "Welding" }, { a: "Forklift", b: "Crane" },
    { a: "Carpentry", b: "Masonry" }, { a: "Roofing", b: "Scaffolding" }
  ];
  const regions = [{ a: true, b: false }, { a: false, b: true }, { a: true, b: true }, { a: false, b: false }];
  const compare = {
    lt: (x, n) => x < n, le: (x, n) => x <= n,
    gt: (x, n) => x > n, ge: (x, n) => x >= n,
    eq: (x, n) => x === n, ne: (x, n) => x !== n
  };
  const symbols = { lt: "<", le: "≤", gt: ">", ge: "≥", eq: "=", ne: "≠" };
  function mask(values, predicate){
    return values.reduce((result, value, index) => result | (predicate(value) ? 1 << index : 0), 0);
  }
  const countChoices = [];
  for(const operator of Object.keys(compare)) for(const n of [0, 1, 2]){
    countChoices.push({ id: operator + n, label: "x " + symbols[operator] + " " + n, mask: mask([0, 1, 2], x => compare[operator](x, n)) });
  }
  const logicChoices = [
    ["and", "A ∧ B", (a, b) => a && b],
    ["or", "A ∨ B", (a, b) => a || b],
    ["xor", "(A ∨ B) ∧ ¬(A ∧ B)", (a, b) => a !== b],
    ["not-both", "¬(A ∧ B)", (a, b) => !(a && b)],
    ["neither", "¬(A ∨ B)", (a, b) => !(a || b)],
    ["a-only", "A ∧ ¬B", (a, b) => a && !b],
    ["b-only", "¬A ∧ B", (a, b) => !a && b],
    ["a", "A", a => a], ["b", "B", (a, b) => b],
    ["not-a", "¬A", a => !a], ["not-b", "¬B", (a, b) => !b],
    ["a-if-b", "B ⇒ A", (a, b) => !b || a],
    ["a-only-if-b", "A ⇒ B", (a, b) => !a || b],
    ["iff", "A ⇔ B", (a, b) => a === b],
    ["unless", "¬A ⇒ B", (a, b) => a || b]
  ].map(([id, label, predicate]) => ({ id, label, mask: mask(regions, r => predicate(r.a, r.b)) }));

  const counts = [
    ["missing-at-most-one", "missing", "le", 1, "Maximum", ["lacks at most one qualification", "lack at most one qualification"], ["lacks no more than one qualification", "lack no more than one qualification"]],
    ["missing-at-least-one", "missing", "ge", 1, "Minimum", ["lacks at least one qualification", "lack at least one qualification"], ["lacks no fewer than one qualification", "lack no fewer than one qualification"]],
    ["missing-exactly-one", "missing", "eq", 1, "Exact", ["lacks exactly one qualification", "lack exactly one qualification"]],
    ["held-at-most-one", "held", "le", 1, "Maximum", ["holds at most one qualification", "hold at most one qualification"], ["holds no more than one qualification", "hold no more than one qualification"]],
    ["held-at-least-one", "held", "ge", 1, "Minimum", ["holds at least one qualification", "hold at least one qualification"], ["holds a minimum of one qualification", "hold a minimum of one qualification"]],
    ["held-exactly-one", "held", "eq", 1, "Exact", ["holds exactly one qualification", "hold exactly one qualification"], ["holds one and only one qualification", "hold one and only one qualification"]],
    ["held-more-than-one", "held", "gt", 1, "Strict comparisons", ["holds more than one qualification", "hold more than one qualification"]],
    ["held-fewer-than-one", "held", "lt", 1, "Strict comparisons", ["holds fewer than one qualification", "hold fewer than one qualification"]],
    ["missing-more-than-one", "missing", "gt", 1, "Strict comparisons", ["lacks more than one qualification", "lack more than one qualification"]],
    ["missing-fewer-than-one", "missing", "lt", 1, "Strict comparisons", ["lacks fewer than one qualification", "lack fewer than one qualification"]],
    ["held-not-at-least-one", "held", "lt", 1, "Negation", ["does not hold at least one qualification", "do not hold at least one qualification"]],
    ["held-not-at-most-one", "held", "gt", 1, "Negation", ["does not hold at most one qualification", "do not hold at most one qualification"]],
    ["missing-not-at-least-one", "missing", "lt", 1, "Negation", ["does not lack at least one qualification", "do not lack at least one qualification"]],
    ["missing-not-at-most-one", "missing", "gt", 1, "Negation", ["does not lack at most one qualification", "do not lack at most one qualification"]],
    ["held-not-exactly-one", "held", "ne", 1, "Negation", ["does not hold exactly one qualification", "do not hold exactly one qualification"]],
    ["held-at-least-two", "held", "ge", 2, "Minimum", ["holds at least two qualifications", "hold at least two qualifications"]],
    ["missing-none", "missing", "eq", 0, "Exact", ["lacks neither qualification", "lack neither qualification"]],
    ["held-none", "held", "eq", 0, "Exact", ["holds neither qualification", "hold neither qualification"]]
  ];
  const logic = [
    { id: "both", category: "Group language", choice: "and", text: () => "An employee holds both qualifications.", group: () => "Select employees who hold both qualifications.", why: "Both means the overlap: the employee must hold A and B." },
    { id: "either-or-both", category: "Group language", choice: "or", text: () => "An employee holds either qualification or both.", group: () => "Select employees who hold at least one of the two qualifications.", why: "At least one includes A only, B only, and Both. It excludes Neither." },
    { id: "exactly-one", category: "Group language", choice: "xor", text: () => "An employee holds either qualification, but not both.", group: () => "Select employees who hold either qualification, but not both.", why: "Exactly one includes the two single-qualification groups. It excludes Both and Neither." },
    { id: "neither", category: "Group language", choice: "neither", text: () => "An employee holds neither qualification.", group: () => "Select employees who hold neither qualification.", why: "Neither means the employee holds no qualification: the region outside both circles." },
    { id: "not-both", category: "Negation", choice: "not-both", text: () => "An employee does not hold both qualifications.", group: () => "Select employees who do not hold both qualifications.", why: "Not both excludes only the overlap. A only, B only, and Neither all qualify. Not both is different from Neither." },
    { id: "not-lack-both", category: "Double negation", choice: "or", text: () => "It is not true that an employee lacks both qualifications.", group: () => "Select employees for whom the statement ‘they lack both qualifications’ is false.", why: "Lacking both means holding neither. Negating that includes everyone with at least one qualification." },
    { id: "not-not-both", category: "Double negation", choice: "and", text: () => "It is false that an employee does not hold both qualifications.", group: () => "Select employees for whom the statement ‘they do not hold both qualifications’ is false.", why: "The two negations cancel. The employee must hold both qualifications." },
    { id: "a-only", category: "Group language", choice: "a-only", text: c => "An employee holds " + c.a + " but does not hold " + c.b + ".", group: c => "Select employees who hold " + c.a + " but do not hold " + c.b + ".", why: "The first qualification is required and the second is excluded: A only." },
    { id: "not-a", category: "Negation", choice: "not-a", text: c => "An employee does not hold " + c.a + ".", group: c => "Select employees who do not hold " + c.a + ".", why: "Not A includes B only and Neither. The employee may hold B, but must not hold A." },
    { id: "only-if", category: "Conditionals", choice: "a-only-if-b", text: c => "An employee holds " + c.a + " only if they hold " + c.b + ".", why: "A only if B means A implies B. B is necessary for A; it does not say that B implies A." },
    { id: "necessary", category: "Conditionals", choice: "a-if-b", text: c => "Holding " + c.a + " is necessary for holding " + c.b + ".", why: "A is necessary for B means B implies A. Reversing the implication changes the statement." },
    { id: "unless", category: "Conditionals", choice: "unless", text: c => "Unless an employee holds " + c.a + ", they hold " + c.b + ".", why: "Unless A, B means if not A, then B. It does not exclude the possibility of holding both." }
  ];
  const templates = new Map();
  function list(values){ return values.length ? values.join(" or ") : "none"; }
  for(let contextIndex = 0; contextIndex < contexts.length; contextIndex++){
    const context = contexts[contextIndex];
    for(const [id, measure, operator, n, category, ...forms] of counts){
      const allowed = [0, 1, 2].filter(x => compare[operator](x, n));
      const groupMask = mask(regions, r => compare[operator](measure === "held" ? Number(r.a) + Number(r.b) : 2 - Number(r.a) - Number(r.b), n));
      const negation = id.includes("not-at-least") ? "‘Not at least’ negates x ≥ " + n + ", giving x < " + n + ". "
        : id.includes("not-at-most") ? "‘Not at most’ negates x ≤ " + n + ", giving x > " + n + ". "
        : id.includes("not-exactly") ? "‘Not exactly’ negates equality. " : "";
      for(let form = 0; form < forms.length; form++) for(const kind of ["language", "groups"]){
        const key = [kind, contextIndex, id, form].join(":");
        templates.set(key, {
          id: key, concept: id, kind, category, context,
          prompt: kind === "language" ? "An employee " + forms[form][0] + "." : "Select employees who " + forms[form][1] + ".",
          definition: "Let x be the number of " + (measure === "missing" ? "missing" : "held") + " qualifications. x can be 0, 1, or 2.",
          scope: "count", correctChoice: operator + n,
          correctMask: kind === "language" ? mask([0, 1, 2], x => compare[operator](x, n)) : groupMask,
          explanation: negation + "Possible " + measure + " counts: " + list(allowed) + ". " + (operator === "le" || operator === "ge" ? "At most and at least include the endpoint. " : operator === "lt" || operator === "gt" ? "A strict comparison excludes the endpoint. " : "") + "Count " + (measure === "missing" ? "what is missing, rather than what is held." : "the qualifications that are held.")
        });
      }
    }
    for(const concept of logic) for(const kind of concept.group ? ["language", "groups"] : ["language"]){
      const key = [kind, contextIndex, concept.id, 0].join(":");
      templates.set(key, {
        id: key, concept: concept.id, kind, category: concept.category, context,
        prompt: kind === "language" ? concept.text(context) : concept.group(context),
        definition: "Let A mean the employee holds " + context.a + "; let B mean the employee holds " + context.b + ".",
        scope: "logic", correctChoice: concept.choice,
        correctMask: logicChoices.find(choice => choice.id === concept.choice).mask,
        explanation: concept.why
      });
    }
  }

  function shuffle(values, random=Math.random){
    const result = [...values];
    for(let i = result.length - 1; i > 0; i--){
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function question(id, choiceIds=null, random=Math.random){
    const template = templates.get(id);
    if(!template) return null;
    const result = { ...template, context: { ...template.context }, choices: [] };
    if(template.kind === "groups") return result;
    const pool = template.scope === "count" ? countChoices : logicChoices;
    if(choiceIds){
      if(!Array.isArray(choiceIds) || choiceIds.length !== 4) return null;
      result.choices = choiceIds.map(key => pool.find(choice => choice.id === key));
      if(result.choices.some(choice => !choice)) return null;
    }
    else{
      const correct = pool.find(choice => choice.id === template.correctChoice);
      const others = [];
      const usedMasks = new Set([correct.mask]);
      for(const choice of shuffle(pool, random)){
        if(usedMasks.has(choice.mask)) continue;
        usedMasks.add(choice.mask);
        others.push(choice);
        if(others.length === 3) break;
      }
      result.choices = shuffle([correct, ...others], random);
    }
    if(new Set(result.choices.map(choice => choice.mask)).size !== 4) return null;
    result.answerIndex = result.choices.findIndex(choice => choice.mask === result.correctMask);
    if(result.answerIndex < 0) return null;
    result.choices = result.choices.map(choice => ({ ...choice }));
    return result;
  }

  function deck(kind, count=20, random=Math.random){
    if(!["language", "groups"].includes(kind)) throw Error("Unknown reasoning module");
    const pool = shuffle([...templates.values()].filter(t => t.kind === kind), random);
    const selected = [];
    for(const category of new Set(pool.map(t => t.category))) selected.push(pool.find(t => t.category === category));
    for(const item of pool){
      if(selected.length >= count) break;
      if(!selected.includes(item)) selected.push(item);
    }
    return shuffle(selected.slice(0, count), random).map(t => question(t.id, null, random));
  }

  function groupNames(context){ return [context.a + " only", context.b + " only", "Both", "Neither"]; }
  function selectedNames(value, context){ return groupNames(context).filter((_, i) => value & (1 << i)); }
  function grade(question, selected){
    if(question.kind === "language"){
      if(!Number.isInteger(selected) || selected < 0 || selected >= 4) return null;
      return { correct: selected === question.answerIndex, missed: 0, extra: 0 };
    }
    if(!Number.isInteger(selected) || selected < 0 || selected > 15) return null;
    return { correct: selected === question.correctMask, missed: question.correctMask & ~selected, extra: selected & ~question.correctMask };
  }
  return { deck, question, grade, groupNames, selectedNames, templateIds: kind => [...templates.values()].filter(t => t.kind === kind).map(t => t.id) };
})();
