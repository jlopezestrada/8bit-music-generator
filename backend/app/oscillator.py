from collections.abc import Callable

import numpy as np

from app.synth import SAMPLE_RATE

TABLE_SIZE = 2048

def wave_table(harmonics: Callable[[np.ndarray], np.ndarray], frequency: float) -> np.ndarray:
    """
    Make one cycle of a wave from its harmonics. Leaving out those that a digital
    file cannot hold avoids the harsh noise of a raw square wave.

    Args:
        harmonics (Callable): Gives the strength of each harmonic number, 1 being the
            note itself. A real strength adds a sine, and an imaginary one a cosine.
        frequency (float): Frequency of the note in Hz.

    Returns:
        np.ndarray: The cycle, from -1 to 1.
    """
    numbers = np.arange(1, min(TABLE_SIZE // 2, int(SAMPLE_RATE / 2 / frequency)))
    spectrum = np.zeros(TABLE_SIZE // 2 + 1, dtype=complex)
    spectrum[numbers] = -1j * harmonics(numbers)
    cycle = np.fft.irfft(spectrum)
    cycle /= np.abs(cycle).max()
    return np.append(cycle, cycle[0])

def play_table(table: np.ndarray, cycles: np.ndarray) -> np.ndarray:
    """
    Read a wave table over time.

    Args:
        table (np.ndarray): Cycle made by wave_table.
        cycles (np.ndarray): Number of cycles played at each sample.

    Returns:
        np.ndarray: Array of wave samples.
    """
    return np.interp(cycles % 1, np.linspace(0, 1, TABLE_SIZE + 1), table)
