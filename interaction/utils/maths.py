class Range:
    def __init__(self, min: float, max: float) -> None:
        self.max = max
        self.min = min

    def __str__(self):
        return f"({self.max}, {self.min})"

    def check_range(self, value: float) -> bool:
        return self.min <= value <= self.max

    def clamp(self, value: float) -> float:
        return max(self.min, min(self.max, value))
