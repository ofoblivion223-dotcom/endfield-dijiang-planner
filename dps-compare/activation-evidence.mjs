// Manually reviewed v1.7.2 full source records; a raw-data change invalidates the evidence.
export const activationEvidence = {
  "entries": [
    {
      "op": "Argent Flow",
      "slot": 2,
      "variant": null,
      "name": "Darkness Cowed",
      "sourceText": "SKILL DESCRIPTION: Argent Flow sweeps his lance and deals Physical DMG to nearby enemies and applies Lift to target(s) in front of him.\nAfter Argent Flow casts his combo skill, his battle skill is temporarily changed to Bolt Rush.\nBolt Rush: Argent Flow mounts his galloper Nuli to leap into mid-air, powers up quickly, and then charges at the target to forcibly apply Electrification and deal Electric DMG to enemies within a large area in front of him. When this Electrification is applied on a target with Electric Infliction, it consumes all Electric Infliction stacks from the target and grants Electrification Status Level +1 per 1 stack consumed. After consuming the target's Electric Infliction, Argent Flow also applies 1 stack of Vulnerability.",
      "trigger": "applies:Electrification",
      "reason": "連携技使用後のボルトラッシュで感電を付与"
    },
    {
      "op": "Arclight",
      "slot": 4,
      "variant": null,
      "name": "Exploding Blitz",
      "sourceText": "SKILL DESCRIPTION: Performs a short forward dash while wreathed in arcs of electricity to deal Electric DMG and apply Electric Infliction to all enemies in the path. The lingering arcs explode after a short while, dealing another hit of Electric DMG. If the enemy has active Electric Infliction, consume the Electric Infliction and forcibly apply Electrification.",
      "trigger": "applies:Electrification",
      "reason": "電磁付着を消費して感電を付与"
    },
    {
      "op": "Zhuang Fangyi",
      "slot": 3,
      "variant": null,
      "name": "Breath of Transformation",
      "sourceText": "COMBO TRIGGER: When the controlled operator's Final Strike or Finisher hits an enemy with Electric Infliction.\nSKILL DESCRIPTION: Zhuang Fangyi creates a Xiranblitz Array that attacks the enemy and deals Electric DMG. If the Array hits an enemy that has Electric Infliction stack(s), then it will consume the said Electric Infliction stack(s), forcibly apply Electrification, and give Ultimate Energy based on the number of stacks consumed.\nIf Electrification is forcibly applied to an enemy that already has Electrification, then apply Status Level +1 to the enemy's Electrification.",
      "trigger": "applies:Electrification",
      "reason": "電磁付着がある敵に連携技を命中させ感電を付与"
    },
    {
      "op": "Liino",
      "slot": 4,
      "variant": null,
      "name": "Dawnstar Concerto",
      "sourceText": "SKILL DESCRIPTION: Liino grants HP Treatment to the entire team, enters her Cosmovoice Stance at the same time, unleashes a continuous display of Stage Pyrotechnics that deals Electric DMG, and then triggers an Electrifying Extravaganza that deals Electric DMG and forcibly applies Electrification to enemies in a large area of effect (AOE).\nCosmovoice Stance: This stance replaces Liino's Vocalist Stance. While active, the stance grants the entire team Electric Amp and Nature Amp (effects are further increased by the attribute of Will) as well as an ATK Boost. The beats of Liino's song also deal Electric DMG to enemies in the AOE and grant continuous HP Treatment to allied operators in the AOE. When the stance ends, Liino deals 3 times the DMG from a single beat to enemies in the AOE, and grants 3 times the HP treatment from a single beat to the entire team. This effect does not trigger if the stance is ended early. \nDuring the stance, her battle skill is replaced with End Stance. Casting the battle skill during Cosmovoice Stance ends it early and does not consume any SP.",
      "trigger": "applies:Electrification",
      "reason": "必殺技の終盤に感電を付与"
    },
    {
      "op": "Alesh",
      "slot": 2,
      "variant": null,
      "name": "Unconventional Lure",
      "sourceText": "SKILL DESCRIPTION: Hooks a block of ice and slams it to deal Physical DMG to the enemy target. When hitting a target with Cryo Infliction, Alesh consumes all of the target's Cryo Infliction stacks, forcibly applies Solidification to the target, and recovers some SP based on the number of stacks consumed. This SP recovery effect can only trigger 1 time, even if the skill hits multiple enemies.",
      "trigger": "applies:Solidification",
      "reason": "寒冷付着を消費し固結を付与"
    },
    {
      "op": "Snowshine",
      "slot": 4,
      "variant": null,
      "name": "Frigid Snowfield",
      "sourceText": "SKILL DESCRIPTION: Leaps into mid-air with a jetpack before slamming down with her shield to deal massive Cryo DMG to enemies in the area of effect. Also generates a Snow Zone (lasting several seconds) that deals Cryo DMG over time to enemies. The Snow Zone forcibly applies Solidification to enemies caught within it for a certain duration.",
      "trigger": "applies:Solidification",
      "reason": "必殺技の雪域で固結を付与"
    },
    {
      "op": "Wulfgard",
      "slot": 4,
      "variant": null,
      "name": "Wolven Fury",
      "sourceText": "SKILL DESCRIPTION: Fire a rapid barrage of shots and unleashes the Wolven Fury to attack nearby enemies, dealing 5 hits of Heat DMG and forcibly applying Combustion.",
      "trigger": "applies:Combustion",
      "reason": "必殺技で燃焼を付与"
    },
    {
      "op": "Kay",
      "slot": 2,
      "variant": null,
      "name": "\"Really Heavy Bash\"",
      "sourceText": "SKILL DESCRIPTION: Kay leaps into mid-air for a short power-up, salvages all her Weapons, then unleashes a powerful ground bash with her heavy hammer. The bash deals Nature DMG (based on her Hot Edgy Naives stacks), applies Nature Infliction on enemies within the area of effect, and consumes all Hot Edgy Naives stacks. If Kay consumes 3 Hot Edgy Naives stacks, she also forcibly applies Combustion on enemies.\nIf ＞ 3 Hot Edgy Naives stacks are consumed, the effects will be the same as those for 3 stacks.",
      "trigger": "applies:Combustion",
      "reason": "戦技で3スタックを消費して燃焼を付与"
    },
    {
      "op": "Arcane",
      "slot": 4,
      "variant": "Array Arcana: INT",
      "name": "Gloompurge",
      "sourceText": "SKILL DESCRIPTION: Arcane creates a Gloompurger Array that immediately deals Nature DMG to enemies within the area of effect (AOE).\nWhen hitting an enemy within the Gloompurger Array with a Finisher or a Final Strike performed by the controlled operator, the Gloompurger Array unleashes a Cluster Strike that deals Area DMG to the said enemy. This effect triggers up to 2 times.\nAfter triggering Cluster Strike 2 times, the ultimate is switched to Gloompurge Arcana.\nGloompurge Arcana: Deals Nature DMG to enemies within a large AOE.\nIntellect (N) ≥ Will (N), Array Arcana: INT is ACTIVE.\nArray Arcana: INT:\n- When created, the Gloompurger Array also forcibly applies Corrosion to enemies in the AOE.",
      "trigger": "applies:Corrosion",
      "reason": "知性型の必殺技で腐食を付与"
    },
    {
      "op": "Akekuri",
      "slot": 3,
      "variant": null,
      "name": "Flash and Dash",
      "sourceText": "COMBO TRIGGER: When an enemy becomes Staggered or hits a Stagger Node. \nSKILL DESCRIPTION: Performs a returning dash with 2 thrust sequences, with each sequence dealing Physical DMG and recovering some SP.",
      "trigger": "sp_recovered",
      "reason": "連携技のSP回復後"
    },
    {
      "op": "Alesh",
      "slot": 3,
      "variant": null,
      "name": "Auger Angling",
      "sourceText": "COMBO TRIGGER: When the Arts Reaction or Originium Crystals of a nearby target is consumed. \nSKILL DESCRIPTION: Opens an angling hole beneath the enemy that deals Physical DMG and recovers some SP. The skill has a chance to hook a Rare Fin that greatly increases the DMG dealt and recovers some more SP.",
      "trigger": "sp_recovered",
      "reason": "連携技のSP回復後"
    },
    {
      "op": "Arclight",
      "slot": 3,
      "variant": null,
      "name": "Peal of Thunder",
      "sourceText": "COMBO TRIGGER: When an enemy suffers Electrification or after an enemy's Electrification is consumed. \nSKILL DESCRIPTION: Blinks to the enemy's side to unleash a flurry of slashes that deals Physical DMG and recovers some SP.",
      "trigger": "sp_recovered",
      "reason": "連携技のSP回復後"
    },
    {
      "op": "Camille",
      "slot": 3,
      "variant": null,
      "name": "Heartstake Thorn",
      "sourceText": "COMBO TRIGGER: When an enemy's Heat Infliction is consumed or absorbed.\nSKILL DESCRIPTION: Performs a returning dash that deals Heat DMG and recovers some SP.",
      "trigger": "sp_recovered",
      "reason": "連携技のSP回復後"
    },
    {
      "op": "Kay",
      "slot": 3,
      "variant": null,
      "name": "\"Really Kwik Smash\"",
      "sourceText": "COMBO TRIGGER: While Kay has ≥ 1 Weapon and either Nature Infliction is applied OR Arts Burst DMG is dealt to the enemy.\nSKILL DESCRIPTION: Kay throws a Weapon at the target to deal Nature DMG. Hitting the enemy recovers some SP and also forcibly applies a Nature Burst. The Weapon will then drop at a random location in the battlefield. Kay salvages the said Weapon when the controlled operator touches it.",
      "trigger": "sp_recovered",
      "reason": "連携技命中時のSP回復後"
    },
    {
      "op": "Pogranichnik",
      "slot": 2,
      "variant": null,
      "name": "The Pulverizing Front",
      "sourceText": "SKILL DESCRIPTION: Pogranichnik performs a 2-sequence slash attack at enemies in front of him, dealing Physical DMG, applying Breach, and recovering SP based on the number of Vulnerability stacks consumed. The SP recovery effect can only trigger 1 time, even if the skill hits multiple targets.",
      "trigger": "sp_recovered",
      "reason": "戦技で脆弱を消費しSPを回復後"
    },
    {
      "op": "Last Rite",
      "slot": 2,
      "variant": null,
      "name": "Esoteric Legacy of Seš'qa",
      "sourceText": "SKILL DESCRIPTION: Performs a Hypothermic Perfusion on the controlled operator's weapon and returns some SP. \nThe next Final Strike performed by the currently controlled operator within a certain duration creates Last Rite's Mirages that unleash an additional attack at the target. This attack deals Cryo DMG and applies Cryo Infliction. \nWhen the controlled operator is Last Rite herself, casting this battle skill does not reset her basic attack sequence.",
      "trigger": "sp_recovered",
      "reason": "戦技のSP返還後"
    },
    {
      "op": "Catcher",
      "slot": 2,
      "variant": null,
      "name": "Rigid Interdiction",
      "sourceText": "SKILL DESCRIPTION: Raises a shield that can block attacks, grants Protection to self and nearby operators, and immediately returns some SP. \nWhen attacked while the said shield is raised, perform a retaliation bash that deals Physical DMG and applies 1 stack of Vulnerability to the attacking enemy.",
      "trigger": "sp_recovered",
      "reason": "戦技のSP返還後"
    },
    {
      "op": "Mimino",
      "slot": 2,
      "variant": null,
      "name": "Counter-Assault Tactic",
      "sourceText": "SKILL DESCRIPTION: The battle skill has 2 different moves when cast consecutively. Battle Skill MOVE 1 is Zone Marking.\nMOVE 1 - Zone Marking: Costs 100 SP. Mimino throws a Portable Defender that temporarily sticks to the target. Casting this skill returns 50 SP and temporarily changes the battle skill to MOVE 2 - Zone Purging.\nWhen the Portable Defender sticks to a target, casting the combo skill Concentrating Fusillade can enhance and set off the Portable Defender. The enhanced Portable Defender then explodes after a 1.5s delay to create an Armed DEF-Zone and deals massive Physical DMG and applies 1 stack of Vulnerability on enemies in a large area of effect (AOE).\nMOVE 2 - Zone Purging: Costs 50 SP. Mimino detonates the Portable Defender to create a Temp DEF-Zone, and deals Physical DMG and applies 1 stack of Vulnerability on enemies in a small AOE.\nOperators entering a Temp DEF-Zone or Armed DEF-Zone gain Protection and Physical Amp.\nIf the Portable Defender fails to hit an enemy, it will detonate quickly to deal Physical DMG and apply 1 stack of Vulnerability on enemies in a small AOE, and create a Temp DEF-Zone.",
      "trigger": "sp_recovered",
      "reason": "戦技1回目のSP返還後"
    },
    {
      "op": "Purrchena",
      "slot": 2,
      "variant": null,
      "name": "I'M NOT SLEEPING!",
      "sourceText": "SKILL DESCRIPTION: Purrchena raises up her shield to block an attack and immediately returns some SP. While Purrchena's shield is up, she grants Protection to herself and nearby operators. During the battle skill, the first successful block extends the shield up duration and returns additional SP. After casting, Purrchena's battle skill is temporarily changed to LEAVE MY FRIENDS ALONE!.\nLEAVE MY FRIENDS ALONE!: Purrchena headbutts a target in front of her to deal Nature DMG and apply Nature Infliction.\nProtection granted during shield-raising is reduced after every blocked attack.",
      "trigger": "sp_recovered",
      "reason": "戦技のSP返還後"
    },
    {
      "op": "Snowshine",
      "slot": 2,
      "variant": null,
      "name": "Saturated Defense",
      "sourceText": "SKILL DESCRIPTION: Raises a shield that can block attacks, grants Protection to self and nearby operators, and immediately returns some SP. \nWhen attacked while the said shield is raised, perform a retaliation bash that deals Cryo DMG and applies Cryo Infliction on the attacker.",
      "trigger": "sp_recovered",
      "reason": "戦技のSP返還後"
    },
    {
      "op": "Tangtang",
      "slot": 2,
      "variant": null,
      "name": "IMA WAVERIDAAH!",
      "sourceText": "SKILL DESCRIPTION: Tangtang jumps out from the water and fires a point-blank shot that deals Cryo DMG to the enemy and creates a Waterspout.\nCasting the battle skill also consumes all nearby Whirlpools to create additional Waterspouts and return some SP based on the number of Waterspouts created.\nWaterspout: Applies 1 stack of Cryo Infliction on enemies within range and deals Cryo DMG over time. If the battle skill creates multiple Waterspouts, they also apply Arts Susceptibility to enemies (but not another stack of Cryo Infliction).\nDMG dealt by the Waterspout is treated as Battle Skill DMG.",
      "trigger": "sp_recovered",
      "reason": "渦を消費して複数の水柱を作る戦技のSP返還後"
    },
    {
      "op": "Antal",
      "slot": 4,
      "variant": null,
      "name": "Overclocked Moment",
      "sourceText": "SKILL DESCRIPTION: Applies temporary Electric Amp and Heat Amp to the entire team.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "必殺技で味方に増幅を付与"
    },
    {
      "op": "Si",
      "slot": 4,
      "variant": null,
      "name": "No One Spoils the Fun",
      "sourceText": "SKILL DESCRIPTION: Si summons a Giant Ink Lung from her painting that deals Cryo DMG and grants temporary Cryo Amp and Heat Amp to the entire team.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "必殺技で味方に増幅を付与"
    },
    {
      "op": "Xaihi",
      "slot": 4,
      "variant": null,
      "name": "Stack Overflow",
      "sourceText": "SKILL DESCRIPTION: Applies temporary Cryo Amp and Nature Amp to the entire team. The attribute of Intellect (INT) increases the Amp effect.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "必殺技で味方に増幅を付与"
    },
    {
      "op": "Liino",
      "slot": 4,
      "variant": null,
      "name": "Dawnstar Concerto",
      "sourceText": "SKILL DESCRIPTION: Liino grants HP Treatment to the entire team, enters her Cosmovoice Stance at the same time, unleashes a continuous display of Stage Pyrotechnics that deals Electric DMG, and then triggers an Electrifying Extravaganza that deals Electric DMG and forcibly applies Electrification to enemies in a large area of effect (AOE).\nCosmovoice Stance: This stance replaces Liino's Vocalist Stance. While active, the stance grants the entire team Electric Amp and Nature Amp (effects are further increased by the attribute of Will) as well as an ATK Boost. The beats of Liino's song also deal Electric DMG to enemies in the AOE and grant continuous HP Treatment to allied operators in the AOE. When the stance ends, Liino deals 3 times the DMG from a single beat to enemies in the AOE, and grants 3 times the HP treatment from a single beat to the entire team. This effect does not trigger if the stance is ended early. \nDuring the stance, her battle skill is replaced with End Stance. Casting the battle skill during Cosmovoice Stance ends it early and does not consume any SP.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "必殺形態で味方に増幅を付与"
    },
    {
      "op": "Gilberta",
      "slot": 4,
      "variant": null,
      "name": "Arcane Staff: Gravity Field",
      "sourceText": "SKILL DESCRIPTION: Creates an Anomalous Gravity Field that instantly deals 1 hit of Nature DMG and applies Nature Infliction to enemies caught in the field. Targets in the Anomalous Gravity Field also suffer from Slow and Arts Susceptibility. The effect of Arts Susceptibility is further increased based on the number of active Vulnerability stacks on the target. \nIf a target in the field is Lifted, the Lifted status will persist until the field wears off.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "必殺技で敵にアーツ脆弱を付与"
    },
    {
      "op": "Ardelia",
      "slot": 2,
      "variant": null,
      "name": "Dolly Rush",
      "sourceText": "SKILL DESCRIPTION: Hops on Mr. Dolly and rams the target to deal Nature DMG. If the target has Corrosion, then consume the Corrosion and apply Physical Susceptibility and Arts Susceptibility to the target.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "腐食を消費し物理・アーツ脆弱を付与"
    },
    {
      "op": "Camille",
      "slot": 2,
      "variant": null,
      "name": "Blazing Exorcism",
      "sourceText": "SKILL DESCRIPTION: Camille summons Firefang Vesperwings that fly towards the enemy to deal Heat DMG and apply Heat Infliction on enemies in a small area of effect. The Firefang Vesperwings then temporarily hover around the target and apply Weakness and Heat Susceptibility to the said target for the duration of the hovering. When the target is defeated, the Firefang Vesperwings fly to another nearby enemy, deal Heat DMG, and apply Heat Infliction, Weakness, and Heat Susceptibility to the new target.\nHitting an enemy with hovering Firefang Vesperwings with Camille's combo skill sets off an explosion after a short delay. This explosion deals additional Heat DMG.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "戦技で敵に弱化・灼熱脆弱を付与"
    },
    {
      "op": "Catcher",
      "slot": 4,
      "variant": null,
      "name": "Textbook Assault",
      "sourceText": "SKILL DESCRIPTION: Swings the greatsword to perform 2 consecutive slashes to deal Physical DMG and apply Weakness, followed by a powerful downward slam that deals massive Physical DMG and applies Knock Down to all enemies within the area of effect.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "必殺技で弱化を付与"
    },
    {
      "op": "Purrchena",
      "slot": 2,
      "variant": null,
      "name": "I'M NOT SLEEPING!",
      "sourceText": "SKILL DESCRIPTION: Purrchena raises up her shield to block an attack and immediately returns some SP. While Purrchena's shield is up, she grants Protection to herself and nearby operators. During the battle skill, the first successful block extends the shield up duration and returns additional SP. After casting, Purrchena's battle skill is temporarily changed to LEAVE MY FRIENDS ALONE!.\nLEAVE MY FRIENDS ALONE!: Purrchena headbutts a target in front of her to deal Nature DMG and apply Nature Infliction.\nProtection granted during shield-raising is reduced after every blocked attack.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "戦技の盾で防護を付与"
    },
    {
      "op": "Snowshine",
      "slot": 2,
      "variant": null,
      "name": "Saturated Defense",
      "sourceText": "SKILL DESCRIPTION: Raises a shield that can block attacks, grants Protection to self and nearby operators, and immediately returns some SP. \nWhen attacked while the said shield is raised, perform a retaliation bash that deals Cryo DMG and applies Cryo Infliction on the attacker.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "戦技の盾で防護を付与"
    },
    {
      "op": "Mimino",
      "slot": 4,
      "variant": null,
      "name": "Direct LoS Firing",
      "sourceText": "SKILL DESCRIPTION: Mimino charges forward and applies Force Lift and temporary Physical Susceptibility to targets in front of her. She then lays down a continuous barrage with her \"Peacekeeper\" Rotary Guns to deal Physical DMG. The attribute of Will increases the effect of the said Physical Susceptibility.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "必殺技で敵に物理脆弱を付与"
    },
    {
      "op": "Arcane",
      "slot": 3,
      "variant": "Array Arcana: WILL",
      "name": "Yinglung Stance IV",
      "sourceText": "Will (N) ＞ Intellect (N), Array Arcana: WILL is ACTIVE.\nCOMBO TRIGGER: When an Arts Infliction is applied on an enemy.\nSKILL DESCRIPTION: Arcane charges at the target and sets up 4 Tactical Doubles that deal Nature DMG and apply another stack of Arts Infliction of the same element, Nature Susceptibility, and Cryo Susceptibility to the target and nearby enemies, and also apply Imprisonment on the said target. When Imprisonment ends, the Tactical Doubles will attack the said target to deal Explosion DMG.\nImprisonment: A debuff that slows all actions.\nArray Arcana: WILL:\n- Applying Imprisonment by casting a combo skill will also slightly pull in enemies near the target.\n- The attribute of Will can further increase the effects of Nature Susceptibility and Cryo Susceptibility applied by the combo skill.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "連携技で自然・寒冷脆弱を付与"
    },
    {
      "op": "Arcane",
      "slot": 3,
      "variant": "Array Arcana: INT",
      "name": "Yinglung Stance IV",
      "sourceText": "Intellect (N) ≥ Will (N), Array Arcana: INT is ACTIVE.\nCOMBO TRIGGER: When Nature Infliction or at least 2 stacks of non-Nature Arts Infliction are applied on an enemy.\nSKILL DESCRIPTION: Arcane charges at the target and sets up 4 Tactical Doubles that apply Nature Susceptibility and Cryo Susceptibility and deal Nature DMG to the target and nearby enemies, and also apply Imprisonment on the said target. When Imprisonment ends, the Tactical Doubles will attack the said target to deal Explosion DMG.\nImprisonment: A debuff that slows all actions.\nArray Arcana: INT:\n- Hitting an enemy under Imprisonment with Arcane's battle skill returns some SP, ends the Imprisonment early, deals Explosion DMG, applies another instance of Nature Susceptibility and Cryo Susceptibility, and deals multiple hits of bonus DMG after a short delay.\n- Combo skill cooldown is shorter.",
      "trigger": "applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness",
      "reason": "連携技で自然・寒冷脆弱を付与"
    },
    {
      "op": "Typhoeus",
      "slot": 2,
      "variant": null,
      "name": "Piercing Arrows of the Woods",
      "sourceText": "SKILL DESCRIPTION: Typhoeus leaps into the air and enters a short Hovering state, during which she can unleash 5 Aerial Basic Attacks (ABATK). Each ABATK can shoot arrows at up to 2 targets and deal Nature DMG.\nWhenever an ABATK hits an enemy with Nature Infliction, it consumes 1 stack of Nature Infliction, grants Typhoeus 1 Sign, and gives additional Ultimate Energy.\nIf Typhoeus has Hunting Arrow(s), she consumes 1 Hunting Arrow and converts the ABATK into a Power Shot.\nPower Shot: After hitting an enemy, Power Shot forcibly applies 1 instance of Nature Burst; if the Power Shot consumes the target's Nature Infliction, then increase the DMG dealt by this Nature Burst.\nIf Typhoeus is the controlled operator, her 5th ABATK is regarded as a Final Strike and a Power Shot, and does not consume Hunting Arrows.",
      "trigger": "applies:Nature Burst|applies:Cryo Burst",
      "reason": "空中攻撃のパワーショットで自然爆発を付与"
    },
    {
      "op": "Kay",
      "slot": 3,
      "variant": null,
      "name": "\"Really Kwik Smash\"",
      "sourceText": "COMBO TRIGGER: While Kay has ≥ 1 Weapon and either Nature Infliction is applied OR Arts Burst DMG is dealt to the enemy.\nSKILL DESCRIPTION: Kay throws a Weapon at the target to deal Nature DMG. Hitting the enemy recovers some SP and also forcibly applies a Nature Burst. The Weapon will then drop at a random location in the battlefield. Kay salvages the said Weapon when the controlled operator touches it.",
      "trigger": "applies:Nature Burst|applies:Cryo Burst",
      "reason": "連携技の命中で自然爆発を付与"
    },
    {
      "op": "Akekuri",
      "slot": 2,
      "variant": null,
      "name": "Burst of Passion",
      "sourceText": "SKILL DESCRIPTION: A frontal slash that deals Heat DMG and applies Heat Infliction.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Alesh",
      "slot": 4,
      "variant": null,
      "name": "One Monster Catch!",
      "sourceText": "SKILL DESCRIPTION: Alesh hooks a fin of unbelievable size and slams it to deal Cryo DMG and apply Cryo Infliction to enemies in a large area of effect in front of him. He recovers some SP on hit, with additional SP gained for each target defeated.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Argent Flow",
      "slot": 3,
      "variant": null,
      "name": "Stars Shifted",
      "sourceText": "COMBO TRIGGER: When an enemy becomes Vulnerable.\nSKILL DESCRIPTION: Argent Flow wields his blade with lightning speed to unleash a multi-sequence attack that deals Electric DMG to enemies along his path. When the final sequence scores a hit, it also applies Electric Infliction. Argent Flow's battle skill is then temporarily changed to Bolt Rush.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Arclight",
      "slot": 4,
      "variant": null,
      "name": "Exploding Blitz",
      "sourceText": "SKILL DESCRIPTION: Performs a short forward dash while wreathed in arcs of electricity to deal Electric DMG and apply Electric Infliction to all enemies in the path. The lingering arcs explode after a short while, dealing another hit of Electric DMG. If the enemy has active Electric Infliction, consume the Electric Infliction and forcibly apply Electrification.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Camille",
      "slot": 2,
      "variant": null,
      "name": "Blazing Exorcism",
      "sourceText": "SKILL DESCRIPTION: Camille summons Firefang Vesperwings that fly towards the enemy to deal Heat DMG and apply Heat Infliction on enemies in a small area of effect. The Firefang Vesperwings then temporarily hover around the target and apply Weakness and Heat Susceptibility to the said target for the duration of the hovering. When the target is defeated, the Firefang Vesperwings fly to another nearby enemy, deal Heat DMG, and apply Heat Infliction, Weakness, and Heat Susceptibility to the new target.\nHitting an enemy with hovering Firefang Vesperwings with Camille's combo skill sets off an explosion after a short delay. This explosion deals additional Heat DMG.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Estella",
      "slot": 2,
      "variant": null,
      "name": "Onomatopoeia",
      "sourceText": "SKILL DESCRIPTION: A lance thrust that fires a stream of freezing sound waves that deal Cryo DMG and apply Cryo Infliction to all enemies along its straight path.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Fluorite",
      "slot": 2,
      "variant": null,
      "name": "Tiny Surprise",
      "sourceText": "SKILL DESCRIPTION: Kicks an Improvised Explosive that sticks to the target, applying Slow and exploding after a short duration. The explosion deals Nature DMG and Nature Infliction to enemies in the area of effect. Defeating the target also sets off the Improvised Explosive immediately.\nOnly 1 Improvised Explosive can be present in the battlefield.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Gilberta",
      "slot": 4,
      "variant": null,
      "name": "Arcane Staff: Gravity Field",
      "sourceText": "SKILL DESCRIPTION: Creates an Anomalous Gravity Field that instantly deals 1 hit of Nature DMG and applies Nature Infliction to enemies caught in the field. Targets in the Anomalous Gravity Field also suffer from Slow and Arts Susceptibility. The effect of Arts Susceptibility is further increased based on the number of active Vulnerability stacks on the target. \nIf a target in the field is Lifted, the Lifted status will persist until the field wears off.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Kay",
      "slot": 2,
      "variant": null,
      "name": "\"Really Heavy Bash\"",
      "sourceText": "SKILL DESCRIPTION: Kay leaps into mid-air for a short power-up, salvages all her Weapons, then unleashes a powerful ground bash with her heavy hammer. The bash deals Nature DMG (based on her Hot Edgy Naives stacks), applies Nature Infliction on enemies within the area of effect, and consumes all Hot Edgy Naives stacks. If Kay consumes 3 Hot Edgy Naives stacks, she also forcibly applies Combustion on enemies.\nIf ＞ 3 Hot Edgy Naives stacks are consumed, the effects will be the same as those for 3 stacks.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Laevatain",
      "slot": 4,
      "variant": null,
      "name": "Twilight",
      "sourceText": "SKILL DESCRIPTION: Laevatain summons her Sviga Lævi and becomes the controlled operator. \nFor a certain duration, her basic attacks (BATK) are enhanced and the Sviga Lævi strikes together with Laevatain, with each attack dealing Heat DMG. BATK sequence 3 also applies Heat Infliction.\nCasting the battle skill, Smouldering Fire, or the combo skill, Seethe, does not shorten the duration of the ultimate, Twilight.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Last Rite",
      "slot": 2,
      "variant": null,
      "name": "Esoteric Legacy of Seš'qa",
      "sourceText": "SKILL DESCRIPTION: Performs a Hypothermic Perfusion on the controlled operator's weapon and returns some SP. \nThe next Final Strike performed by the currently controlled operator within a certain duration creates Last Rite's Mirages that unleash an additional attack at the target. This attack deals Cryo DMG and applies Cryo Infliction. \nWhen the controlled operator is Last Rite herself, casting this battle skill does not reset her basic attack sequence.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Perlica",
      "slot": 2,
      "variant": null,
      "name": "Protocol ω: Strike",
      "sourceText": "SKILL DESCRIPTION: Unleashes a bolt of electro-magnetic energy that deals Electric DMG and Electric Infliction to enemies in a small area.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Purrchena",
      "slot": 2,
      "variant": null,
      "name": "I'M NOT SLEEPING!",
      "sourceText": "SKILL DESCRIPTION: Purrchena raises up her shield to block an attack and immediately returns some SP. While Purrchena's shield is up, she grants Protection to herself and nearby operators. During the battle skill, the first successful block extends the shield up duration and returns additional SP. After casting, Purrchena's battle skill is temporarily changed to LEAVE MY FRIENDS ALONE!.\nLEAVE MY FRIENDS ALONE!: Purrchena headbutts a target in front of her to deal Nature DMG and apply Nature Infliction.\nProtection granted during shield-raising is reduced after every blocked attack.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Rossi",
      "slot": 4,
      "variant": null,
      "name": "\"Razorclaw\" Ambuscade",
      "sourceText": "SKILL DESCRIPTION: Rossi flutters her cape and unleashes a flurry of stabs that quickly deals multiple sequences of Heat DMG to the target. She then performs a two-sequence slash attack with her dagger that deals massive Heat DMG and applies Heat Infliction.\nWhen this skill successfully scores a critical hit, it deals higher Critical DMG.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Si",
      "slot": 2,
      "variant": null,
      "name": "Brushwork Realm",
      "sourceText": "SKILL DESCRIPTION: Si deals Cryo DMG and applies Artful Intent, Immobilization, and Cryo Infliction (or Heat Infliction if a Heat element operator is in Team Position 01) on the target. After a target with Artful Intent takes DMG, part of the DMG taken is recorded. When the duration of Artful Intent ends, it bursts and deals Fixed DMG equal to the DMG recorded. After casting the skill, Si's battle skill is temporarily changed to Initial Stroke.\nInitial Stroke: Costs 15 SP. Si pulls an Inksoul from a target with Artful Intent. All DMG dealt and effects applied to the Inksoul will also be dealt to its host (the said target). The Inksoul lasts as long as the remaining duration of Artful Intent. After casting the skill, Si's battle skill is temporarily changed to Final Stroke.\nFinal Stroke: Costs no SP. Makes the Inksoul disappear early. When disappearing, the Inksoul will move to its host and trigger a burst like the ending burst of Artful Intent.\nWhen dealing DMG or applying effects to both the Inksoul and the host, only 1 instance of the DMG or effect is dealt/applied. If the host is defeated during the Inksoul's duration, it will link to another enemy in combat and apply Artful Intent to it. This does not reset the duration of Artful Intent. If a target with Artful Intent is defeated without having its Inksoul drawn out of it, the defeated target will drop an Inksoul at its location.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Snowshine",
      "slot": 2,
      "variant": null,
      "name": "Saturated Defense",
      "sourceText": "SKILL DESCRIPTION: Raises a shield that can block attacks, grants Protection to self and nearby operators, and immediately returns some SP. \nWhen attacked while the said shield is raised, perform a retaliation bash that deals Cryo DMG and applies Cryo Infliction on the attacker.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Tangtang",
      "slot": 2,
      "variant": null,
      "name": "IMA WAVERIDAAH!",
      "sourceText": "SKILL DESCRIPTION: Tangtang jumps out from the water and fires a point-blank shot that deals Cryo DMG to the enemy and creates a Waterspout.\nCasting the battle skill also consumes all nearby Whirlpools to create additional Waterspouts and return some SP based on the number of Waterspouts created.\nWaterspout: Applies 1 stack of Cryo Infliction on enemies within range and deals Cryo DMG over time. If the battle skill creates multiple Waterspouts, they also apply Arts Susceptibility to enemies (but not another stack of Cryo Infliction).\nDMG dealt by the Waterspout is treated as Battle Skill DMG.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Wulfgard",
      "slot": 3,
      "variant": null,
      "name": "Frag Grenade·β",
      "sourceText": "COMBO TRIGGER: When an Arts Infliction is applied to an enemy. \nSKILL DESCRIPTION: Throws a frag grenade at the target's location that explodes upon hitting the ground, dealing Heat DMG and Heat Infliction to nearby enemies.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Xaihi",
      "slot": 3,
      "variant": null,
      "name": "Stress Testing",
      "sourceText": "COMBO TRIGGER: When the Auxiliary Crystal uses up its HP treatments. \nSKILL DESCRIPTION: Quickly charges up the Auxiliary Crystal and launches it at the enemy to deal Cryo DMG and Cryo Infliction.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Yvonne",
      "slot": 2,
      "variant": null,
      "name": "Brr-Brr-Bomb β",
      "sourceText": "SKILL DESCRIPTION: Throws a freezing bomb. The bomb explodes when it hits the enemy to deal Cryo DMG. If hitting an enemy with Cryo Infliction or Nature Infliction, then consume all Arts Infliction stacks, forcibly apply Solidification, and deal Cryo DMG to the target based on the number of stacks consumed.\nAfter the battle skill successfully applies Solidification, Yvonne gains additional Ultimate Energy based on the number of stacks consumed. This Ultimate Energy Gain effect can only trigger 1 time, even if the skill hits multiple enemies.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Zhuang Fangyi",
      "slot": 4,
      "variant": null,
      "name": "Smiting Tempest",
      "sourceText": "SKILL DESCRIPTION: Transforms into the Empyrean of Truth that grants these enhancements:\nZhuang Fangyi's basic attacks are enhanced and her actions are harder to interrupt;\nBattle skill Mantra of Sundering gains a higher DMG multiplier and an increased effect range, and the final Thunder Strike also applies Electric Infliction to the target hit.\nCombo skill Breath of Transformation gains a higher DMG multiplier, cooldown becomes 4 times faster, and effects are applied to enemies within a small area.\nThe first casting of the battle skill Mantra of Sundering does not consume SP nor Electrification, and if a target is available, the battle skill is guaranteed to create 3 Sunderblades even if the target has no Electrification.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Arcane",
      "slot": 2,
      "variant": "Array Arcana: INT",
      "name": "Jadecrushing Grid",
      "sourceText": "SKILL DESCRIPTION: Creates a Jadecrushing Grid that deals Nature DMG and applies Nature Infliction to enemies within the area of effect.\nIntellect (N) ≥ Will (N), Array Arcana: INT is ACTIVE.\nArray Arcana: INT:\n- Deals more DMG.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    },
    {
      "op": "Arcane",
      "slot": 2,
      "variant": "Array Arcana: WILL",
      "name": "Jadecrushing Grid",
      "sourceText": "SKILL DESCRIPTION: Creates a Jadecrushing Grid that deals Nature DMG and applies Nature Infliction to enemies within the area of effect.\nWill (N) ＞ Intellect (N), Array Arcana: WILL is ACTIVE.\nArray Arcana: WILL:\n- When dealing DMG, the array also pulls in enemies within the area of effect.",
      "trigger": "applies:Arts Infliction",
      "reason": "装備者自身が同一敵のアーツ付着を2段階以上にした後（効果中）"
    }
  ],
  "effectPins": {
    "gear-set.aic-fieldwork": "[\"3-piece set effect: Wearer gains DMG Dealt +20% for all types of DMG, 10% DMG Reduction against all types of DMG, and Ultimate Gain Efficiency +10%.\",[{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_reduction\",\"unit\":\"frac\",\"value\":0.1,\"rawValue\":10,\"target\":\"self\",\"trigger\":null},{\"stat\":\"ult_gain_eff\",\"unit\":\"frac\",\"value\":0.1,\"rawValue\":10,\"target\":\"self\",\"trigger\":null}],false,null,\"confirmed\"]",
    "gear-set.aic-heavy": "[\"3-piece set effect: Wearer's HP +500. \\nAfter the wearer defeats an enemy, the wearer restores 100 HP. Effect trigger cooldown: 5s.\",[{\"stat\":\"hp_flat\",\"unit\":\"flat\",\"value\":500,\"rawValue\":500,\"target\":\"self\",\"trigger\":null}],false,\"100 HP per kill — there are no kills on the dummy\",\"inferred\"]",
    "gear-set.aic-light": "[\"3-piece set effect: Wearer's HP +500. \\nAfter the wearer defeats an enemy, the wearer gains ATK +20 for 5s.\",[{\"stat\":\"hp_flat\",\"unit\":\"flat\",\"value\":500,\"rawValue\":500,\"target\":\"self\",\"trigger\":null}],false,\"ATK +20 for 5 s per kill — there are no kills on the dummy\",\"inferred\"]",
    "gear-set.aburrey-s-legacy": "[\"3-piece set effect: Wearer's Skill DMG +24%. \\nWhen the wearer casts a battle skill, combo skill, or ultimate, the wearer gains ATK +5% for 15s. The buff from each of the three skill types is unique and does not stack with itself.\",[{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.05,\"rawValue\":5,\"target\":\"self\",\"trigger\":\"cast:Battle Skill\",\"duration\":15},{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.05,\"rawValue\":5,\"target\":\"self\",\"trigger\":\"cast:Combo Skill\",\"duration\":15},{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.05,\"rawValue\":5,\"target\":\"self\",\"trigger\":\"cast:Ultimate\",\"duration\":15},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.24,\"rawValue\":24,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Battle Skill\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.24,\"rawValue\":24,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Combo Skill\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.24,\"rawValue\":24,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Ultimate\"}],false,null,\"inferred\"]",
    "gear-set.armored-msgr": "[\"3-piece set effect: Wearer's Strength +50. \\nWhen the wearer's HP is below 50%, the wearer gains 30% DMG Reduction against all types of DMG.\",[{\"stat\":\"attr\",\"unit\":\"flat\",\"value\":50,\"rawValue\":50,\"target\":\"self\",\"trigger\":null,\"attribute\":\"STR\"}],false,\"DMG Reduction 30 % below 50 % HP\",\"inferred\"]",
    "gear-set.bonekrusha": "[\"3-piece set effect: Wearer's ATK +15%. \\nWhen the wearer casts a combo skill, the wearer gains 1 stack of Bonekrushing Smash that grants the wearer's next battle skill DMG Dealt +30%. Bonekrushing Smash can stack 2 time(s).\",[{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.15,\"rawValue\":15,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.3,\"rawValue\":30,\"target\":\"self\",\"trigger\":\"cast:Combo Skill\",\"skillType\":\"Battle Skill\",\"name\":\"Bonekrushing Smash\",\"stacks\":{\"max\":2,\"perTrigger\":1},\"spentBy\":\"cast:Battle Skill\"}],false,null,\"inferred\"]",
    "gear-set.catastrophe": "[\"3-piece set effect: Wearer's Ultimate Gain Efficiency +20%.\\nThe wearer casts a battle skill, the action returns 50 SP. This effect only triggers 1 time per battle.\",[{\"stat\":\"ult_gain_eff\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":null}],false,\"50 SP for a battle skill — once per fight\",\"inferred\"]",
    "gear-set.deep-rampart": "[\"3-piece set effect: Wearer's Arts DMG Dealt +16%.\\nWhen the wearer applies Nature Burst or Cryo Burst, the wearer gains Arts Intensity +16 for 20s. Max stacks for this effect: 3. Duration of each stack is counted separately. Effect only triggers once every 0.1s.\",[{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.16,\"rawValue\":16,\"target\":\"self\",\"trigger\":null,\"element\":\"Arts\"},{\"stat\":\"arts_intensity\",\"unit\":\"flat\",\"value\":16,\"rawValue\":16,\"target\":\"self\",\"trigger\":\"applies:Nature Burst|applies:Cryo Burst\",\"stacks\":{\"max\":3,\"perTrigger\":1},\"duration\":20}],false,null,\"inferred\"]",
    "gear-set.eternal-xiranite": "[\"3-piece set effect: Wearer's HP +1000.\\nAfter the wearer applies Amp, Protection, Susceptibility, or Weakness, other teammates gain DMG Dealt +16% for 15s. This effect cannot stack.\",[{\"stat\":\"hp_flat\",\"unit\":\"flat\",\"value\":1000,\"rawValue\":1000,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.16,\"rawValue\":16,\"target\":\"others\",\"trigger\":\"applies:Amp|applies:Protection|applies:Susceptibility|applies:Weakness\",\"duration\":15}],false,null,\"confirmed\"]",
    "gear-set.frontiers": "[\"3-piece set effect: Wearer's Combo Skill Cooldown Reduction +15%.\\nAfter the wearer's skill recovers SP, the team gains DMG +16% for 15s. This effect cannot stack.\",[{\"stat\":\"cooldown_pct\",\"unit\":\"frac\",\"value\":-0.15,\"rawValue\":-15,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Combo Skill\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.16,\"rawValue\":16,\"target\":\"team\",\"trigger\":\"sp_recovered\",\"duration\":15}],false,null,\"confirmed\"]",
    "gear-set.grizzled-edge": "[\"3-piece set effect: Wearer's ATK +8%.\\nWhen the wearer applies Crush or Breach, the wearer gains Physical DMG Dealt +[6% × Max number of Vulnerability stacks consumed from one enemy] for 20s. If the target already has Physical Susceptibility, is Staggered, or has attached Originium Crystals, increase the aforementioned buff to 1.5 times. This buff cannot stack.\",[{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.08,\"rawValue\":8,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.06,\"rawValue\":6,\"target\":\"self\",\"trigger\":\"applies:Crush|applies:Breach\",\"element\":\"Physical\",\"stacks\":{\"max\":4,\"perTrigger\":1,\"from\":\"consumed\"},\"duration\":20,\"boost\":{\"factor\":1.5,\"targetHas\":[\"Physical Susceptibility\",\"Staggered\",\"Originium Crystals\"]}}],false,null,\"confirmed\"]",
    "gear-set.hot-work": "[\"3-piece set effect: Wearer's Arts Intensity +30. \\nAfter the wearer applies Combustion, the wearer gains Heat DMG +50% for 10s. After the wearer applies Corrosion, the wearer gains Nature DMG +50% for 10s. The aforementioned effects cannot stack.\",[{\"stat\":\"arts_intensity\",\"unit\":\"flat\",\"value\":30,\"rawValue\":30,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.5,\"rawValue\":50,\"target\":\"self\",\"trigger\":\"applies:Combustion\",\"element\":\"Heat\",\"duration\":10},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.5,\"rawValue\":50,\"target\":\"self\",\"trigger\":\"applies:Corrosion\",\"element\":\"Nature\",\"duration\":10}],false,null,\"inferred\"]",
    "gear-set.lynx": "[\"3-piece set effect: Wearer's HP Treatment Efficiency +20%. \\nAfter the wearer gives HP treatment to an allied target, that target also gains 15% DMG Reduction against all types of DMG for 10s. If the said treatment exceeds the target's Max HP, the target gains 30% DMG Reduction against all types of DMG. The aforementioned effects cannot stack.\",[{\"stat\":\"treatment\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":null}],false,\"DMG Reduction for the healed — defence, does not affect damage\",\"inferred\"]",
    "gear-set.mi-security": "[\"3-piece set effect: Wearer's Critical Rate +5%. \\nAfter the wearer scores a critical hit, the wearer gains ATK +5% for 5s. This effect can reach 5 stacks. At max stacks, grant an additional Critical Rate +5%. This effect cannot stack.\",[{\"stat\":\"crit_rate\",\"unit\":\"frac\",\"value\":0.05,\"rawValue\":5,\"target\":\"self\",\"trigger\":null},{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.05,\"rawValue\":5,\"target\":\"self\",\"trigger\":\"crit\",\"stacks\":{\"max\":5,\"perTrigger\":1},\"duration\":5}],false,\"Critical Rate +5 % at five stacks\",\"inferred\"]",
    "gear-set.mordvolt-insulation": "[\"3-piece set effect: Wearer's Intellect +50. \\nWhen the wearer's HP is above 80%, Arts DMG +20%.\",[{\"stat\":\"attr\",\"unit\":\"flat\",\"value\":50,\"rawValue\":50,\"target\":\"self\",\"trigger\":null,\"attribute\":\"INT\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":\"hp_above:80\",\"element\":\"Arts\"}],false,null,\"inferred\"]",
    "gear-set.mordvolt-resistant": "[\"3-piece set effect: Wearer's Will +50. \\nWhen the wearer's HP is below 50%, Treatment Effect +30%.\",[{\"stat\":\"attr\",\"unit\":\"flat\",\"value\":50,\"rawValue\":50,\"target\":\"self\",\"trigger\":null,\"attribute\":\"WIL\"}],false,\"Treatment +30 % below 50 % HP\",\"inferred\"]",
    "gear-set.pulser-labs": "[\"3-piece set effect: Wearer's Arts Intensity +30. \\nAfter the wearer applies Electrification, the wearer gains Electric DMG+50% for 10s. After the wearer applies Solidification, the wearer gains Cryo DMG+50% for 10s. The aforementioned effects cannot stack.\",[{\"stat\":\"arts_intensity\",\"unit\":\"flat\",\"value\":30,\"rawValue\":30,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.5,\"rawValue\":50,\"target\":\"self\",\"trigger\":\"applies:Electrification\",\"element\":\"Electric\",\"duration\":10},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.5,\"rawValue\":50,\"target\":\"self\",\"trigger\":\"applies:Solidification\",\"element\":\"Cryo\",\"duration\":10}],false,null,\"inferred\"]",
    "gear-set.qingbo": "[\"3-piece set effect: Wearer's Combo Skill Cooldown Reduction +15%.\\nWhen the wearer casts a combo skill, the wearer gains Skill DMG Dealt +20% (for every skill) for 15s. This effect can reach 2 stacks. Duration of each stack is counted separately.\",[{\"stat\":\"cooldown_pct\",\"unit\":\"frac\",\"value\":-0.15,\"rawValue\":-15,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Combo Skill\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":\"cast:Combo Skill\",\"skillType\":\"Battle Skill\",\"stacks\":{\"max\":2,\"perTrigger\":1},\"duration\":15},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":\"cast:Combo Skill\",\"skillType\":\"Combo Skill\",\"stacks\":{\"max\":2,\"perTrigger\":1},\"duration\":15},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":\"cast:Combo Skill\",\"skillType\":\"Ultimate\",\"stacks\":{\"max\":2,\"perTrigger\":1},\"duration\":15}],false,null,\"inferred\"]",
    "gear-set.roving-msgr": "[\"3-piece set effect: Wearer's Agility +50. \\nWhen the wearer's HP is above 80%, Physical DMG +20%.\",[{\"stat\":\"attr\",\"unit\":\"flat\",\"value\":50,\"rawValue\":50,\"target\":\"self\",\"trigger\":null,\"attribute\":\"AGL\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":\"hp_above:80\",\"element\":\"Physical\"}],false,null,\"inferred\"]",
    "gear-set.swordmancer": "[\"3-piece set effect: Wearer's Stagger Efficiency Bonus +20%.\\nAfter the wearer applies a Physical Status, the wearer also performs 1 hit that deals 250% ATK of Physical DMG and [10 Stagger]. Effect trigger cooldown: 15s.\",[{\"stat\":\"stagger_eff\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":null},{\"stat\":\"extra_hit\",\"unit\":\"frac\",\"value\":2.5,\"rawValue\":250,\"target\":\"self\",\"trigger\":\"applies:Physical Status\",\"element\":\"Physical\",\"name\":\"Swordmancer hit\",\"cooldown\":15,\"stagger\":10}],false,null,\"confirmed\"]",
    "gear-set.tide-surge": "[\"3-piece set effect: Wearer's Skill DMG Dealt +20%.\\nAfter the wearer applies 2 or more stacks of Arts Infliction on the enemy, the wearer gains Arts DMG Dealt +35% for 15s. This effect cannot stack.\",[{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.35,\"rawValue\":35,\"target\":\"self\",\"trigger\":\"applies:Arts Infliction\",\"element\":\"Arts\",\"duration\":15},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Battle Skill\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Combo Skill\"},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":null,\"skillType\":\"Ultimate\"}],false,\"Arts +35 % — after 2+ infliction stacks; the track arms it on the first\",\"inferred\"]",
    "gear-set.type-50-yinglung": "[\"3-piece set effect: Wearer's ATK +15%. \\nWhen any operator in the team casts a battle skill, the wearer gains 1 stack of Yinglung's Edge that gives DMG +20% to the wearer's next combo skill. Yinglung's Edge can stack 3 time(s).\",[{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.15,\"rawValue\":15,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.2,\"rawValue\":20,\"target\":\"self\",\"trigger\":\"team_cast:Battle Skill\",\"skillType\":\"Combo Skill\",\"name\":\"Yinglung's Edge\",\"stacks\":{\"max\":3,\"perTrigger\":1},\"spentBy\":\"cast:Combo Skill\"}],false,null,\"inferred\"]",
    "gear-set.xiranflow": "[\"3-piece set effect: Wearer's ATK +10%.\\nWhenever the wearer consumes Electrification or Corrosion, the wearer gains a number of buff stacks equal to the Status Level of the Arts Reaction consumed, with each buff stack giving Electric DMG Dealt and Nature DMG Dealt +15% for 25s. Max number of buff stacks: 3. Duration of each stack is counted separately.\",[{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.1,\"rawValue\":10,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.15,\"rawValue\":15,\"target\":\"self\",\"trigger\":\"consumes:Electrification|consumes:Corrosion\",\"element\":\"Electric\",\"stacks\":{\"max\":3,\"perTrigger\":1},\"duration\":25},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.15,\"rawValue\":15,\"target\":\"self\",\"trigger\":\"consumes:Electrification|consumes:Corrosion\",\"element\":\"Nature\",\"stacks\":{\"max\":3,\"perTrigger\":1},\"duration\":25}],false,\"stacks equal to the Status Level of the reaction consumed; the model gives one stack per consumption\",\"inferred\"]",
    "gear-set.thertech": "[\"3-piece set effect: Wearer's ATK +8%.\\nAfter the wearer applies Vulnerability, the wearer gains Physical DMG Dealt +8% for 15s. This effect can reach 4 stacks. If the target has 4 stacks of Vulnerability, the wearer gains an additional Physical DMG Dealt +16% for 10s. This effect cannot stack.\",[{\"stat\":\"atk_pct\",\"unit\":\"frac\",\"value\":0.08,\"rawValue\":8,\"target\":\"self\",\"trigger\":null},{\"stat\":\"dmg_bonus\",\"unit\":\"frac\",\"value\":0.08,\"rawValue\":8,\"target\":\"self\",\"trigger\":\"applies:Vulnerability\",\"element\":\"Physical\",\"stacks\":{\"max\":4,\"perTrigger\":1},\"duration\":15}],false,\"another Physical +16 % for 10 s if the target has 4 Vulnerability stacks\",\"inferred\"]"
  }
}
;
