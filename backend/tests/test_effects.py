import numpy as np
import pytest

from app.console import TICK
from app.effects import EFFECTS, make_effect, render_effect
from app.notes import SEMITONES
from app.synth import SAMPLE_RATE
from effects import main

SEEDS = range(20)

@pytest.mark.parametrize("kind", EFFECTS)
def test_effects_are_short_and_clean(kind):
    """
    Test that every variation has the same peak, starts and ends without a click, and
    lasts at most two seconds.
    """
    for seed in SEEDS:
        wave = render_effect(make_effect(kind, seed))[:, 0]
        assert np.abs(wave).max() == pytest.approx(0.7, abs=0.001)
        assert abs(wave[0]) < 0.05
        assert not wave[-100:].any()
        assert 0.05 < len(wave) / SAMPLE_RATE < 2

@pytest.mark.parametrize("kind", EFFECTS)
def test_seed_repeats_the_effect(kind):
    """
    Test that a seed always gives the same effect, and other seeds give others.
    """
    waves = [render_effect(make_effect(kind, seed)).tobytes() for seed in SEEDS]
    assert waves[3] == render_effect(make_effect(kind, 3)).tobytes()
    assert len(set(waves)) == len(SEEDS)

def test_effects_move_as_they_say():
    """
    Test that jumps and charges rise, lasers and ice fall, and a ball bounces less each time.
    """
    for seed in SEEDS:
        (jump,), (laser,) = (make_effect(kind, seed).channels for kind in ("jump", "laser"))
        assert jump.frequencies[-1] > 1.5 * jump.frequencies[0]
        assert laser.frequencies[-1] < 0.5 * laser.frequencies[0]

        charge, freeze, bounce = (make_effect(kind, seed).channels[-1] for kind in ("charge", "freeze", "bounce"))
        assert charge.frequencies[-1] > 1.5 * charge.frequencies[0]
        assert freeze.frequencies[-1] < freeze.frequencies[0]
        assert bounce.levels[len(bounce.levels) // 2:].max() < bounce.levels[0]

@pytest.mark.parametrize("kind", ["coin", "powerup", "click", "error", "heal", "freeze"])
def test_notes_fit_the_key(kind):
    """
    Test that the notes are the root, the fourth or the fifth of the key, in tune.
    """
    for seed in SEEDS:
        effect = make_effect(kind, seed, key="D")
        semitones = 12 * np.log2(effect.channels[0].frequencies / 440) + SEMITONES.index("A") - SEMITONES.index("D")
        assert semitones == pytest.approx(np.round(semitones), abs=0.01)
        assert set(np.round(semitones).astype(int) % 12) <= {0, 5, 7, 10} # 10 is a fourth above the fourth

def test_pitch_and_length():
    """
    Test that an effect can be moved an octave up and made twice as long.
    """
    usual = make_effect("coin", 1)
    other = make_effect("coin", 1, pitch=12, length=2)
    assert len(render_effect(other)) == 2 * len(render_effect(usual))
    assert other.channels[0].frequencies[::2] == pytest.approx(2 * usual.channels[0].frequencies)

    wave = render_effect(make_effect("coin", 1, key="A", length=2))[:TICK * 6, 0]
    strongest = np.fft.rfftfreq(SAMPLE_RATE, 1 / SAMPLE_RATE)[np.abs(np.fft.rfft(wave, SAMPLE_RATE)).argmax()]
    assert strongest == pytest.approx(make_effect("coin", 1, key="A").channels[0].frequencies[0], rel=0.02)

@pytest.mark.parametrize("options", [
    {"kind": "boing"}, {"seed": -1}, {"key": "H"}, {"pitch": 13}, {"length": 0}, {"length": 3},
])
def test_wrong_options(options):
    """
    Test that an unknown or impossible option raises a clear ValueError.
    """
    with pytest.raises(ValueError, match=f"{next(iter(options))} must be"):
        make_effect(**{"kind": "coin", **options})

def test_main_saves_effects(tmp_path):
    """
    Test that the command line saves the chosen effects, or all of them.
    """
    main(["coin", "jump", "--seed", "5", "--format", "ogg", "--folder", str(tmp_path)])
    assert {path.name for path in tmp_path.iterdir()} == {"coin-5.ogg", "jump-5.ogg"}

    main(["--folder", str(tmp_path / "all")])
    assert len(list((tmp_path / "all").iterdir())) == len(EFFECTS)

    with pytest.raises(SystemExit):
        main(["boing", "--folder", str(tmp_path / "wrong")])
    assert not (tmp_path / "wrong").exists()
