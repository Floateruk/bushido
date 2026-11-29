/* Rule definitions taken from Bushido: Risen Sun rulebook (Revision 2, Q3 2025), Traits and Special Abilities.
   Only rules that the newrecruit list PDFs did not already define are listed here. */
module.exports = { glossary: {
  "Believer": "Written as Believer [Descriptor](X/Y”). Friendly [Descriptor] models within Y” of this model reduce the cost of their Ki Feats by X. X cannot be less than 0. (A Ki Feat or Boost cannot be reduced below 1 Ki by modifiers.)",
  "Channel": "Written as Channel (X/Y”). Once per turn, during this model’s activation it may remove up to X Ki tokens from its profile card. Its Controller then distributes those Ki tokens to any other Friendly model(s) within Y”.",
  "Mettle": "Written as Mettle (X). When this model is not the Activating model in an opposed Ki test, the attacker must discard its X highest dice rolled before the final result is calculated.",
  "Sixth Sense": "This model is never Surprised, ignores the Camouflage trait and has Immune [Blind].",
  "Spirit": "Written as Spirit (X). This model modifies its Ki Statistic by X when resolving Ki tests or when attempting to Target or move into BtB with a Disguised model. Apply this before gaining any dice for having zero or lower Ki Statistic in any test. This model’s Ki Statistic may exceed double the base Statistic by X; models with Ki Statistic 0 may Ki Boost to 1 and then add X.",
  "Dodge": "Written as Dodge (X). During a Melee Exchange this model may pick up to X Attack dice rolled by its Opponent to be re-rolled. The same dice may only be re-rolled once due to this model’s trait.",
  "Critical Attack": "If this model’s Attack is successful, and the individual dice results of the Damage Roll are the same number, remove the Defender from play.",
  "Dual Attack": "If the Attack is Successful, after rolling Damage, make one more Damage roll at the same success level.",
  "Stun Attack": "If the attack is Successful, the Defender gains a Stunned Marker after the Damage Roll.",
  "Throw Attack": "If the Attack is successful, the Defender is moved 2” in a straight line and becomes Prone. The Defender suffers half the Wounds from the Damage Roll caused by this Attack. The Attacker chooses the path, to a point in its LoS.",
  "Banzai!": "This model may make a Charge Action as a Standard Simple action, rather than a Complex action.",
  "Cavalry": "Written as Cavalry (X”). Before or after this model performs any action it may Walk X”.",
  "Unstable": "This model treats each inch moved in Difficult Terrain elements as 4” rather than 2”. If a model with this trait gains the Lightfooted Trait, it counts as having neither trait.",
  "Leadership": "Written as Leadership [Descriptor](X/Y”). Whilst within Y” Friendly [Descriptor] models add X to the final Result when taking a Fear Test. If in range of multiple models with Leadership, use only the highest X value.",
  "Impetuous": "Written as Impetuous (X). If this model is on the Battlefield during the Starting Phase, this model gains X Impetuous Markers. While this model has Impetuous Markers, it has the Fearless trait.",
  "Jump Up": "At the start of this model’s activation, but before its action is declared, you may remove any Prone markers from this model.",
  "Fire": "Written as Fire (X/Y). Each time this model inflicts wounds using this weapon, the Enemy model gains X Fire Y markers. If a model has multiple sources of fire traits, it may only use one at any given time.",
  "Slam Attack": "If the Attack is successful, the Defender is moved 3” directly away from the Attacker and becomes Prone. The Defender suffers half the Wounds from the Damage Roll caused by this Attack.",
  "Strong": "This model makes Size tests at +1 Dice. When this model makes a Damage Roll, roll 3D6 and choose the two highest dice. If a model has both Strong and Weak traits, the effects of both are cancelled. This trait may be further modified to specify weapons or Descriptors of weapon, e.g. Strong [Melee].",
  "Unblockable": "Written as Unblockable (X). During this model’s Melee Exchanges the Enemy model must remove its X highest Defence dice rolled before the final Defence result is calculated.",
  "Scout": "Written as Scout (X/Y”). This model may deploy after both player’s normal Deployment and may deploy anywhere within Y” of the Controlling player’s normal Deployment Zone. If a Warband contains one or more models with Scout, the player adds the highest X value to the result of Deployment Tactical Tests. If both players have models with Scout the loser of the Deployment Tactical Test deploys their models with Scout first."
} };
