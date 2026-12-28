# Dory 2 pilot

The initial one-loop run used the 4,096-token total output cap with no separate thinking budget. It finished 20 turns with thinking off. With thinking on, its first four requests each consumed 4,096 tokens without a usable final response. The pilot was interrupted during the fifth request. Its log ends there.

The scored comparison started again from an empty session. The final run reserves at most 2,048 of the 4,096 tokens for thinking on both models. All Dory settings use this policy. The pilot is excluded from the comparison.
