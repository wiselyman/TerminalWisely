/// Previous `/proc/stat` aggregate sample for one SSH session.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CpuJiffies {
    pub idle: u64,
    pub total: u64,
}

/// Busy percent from two `/proc/stat` samples. `None` if totals did not advance.
pub fn cpu_usage_from_jiffies(prev: CpuJiffies, next: CpuJiffies) -> Option<f32> {
    if next.total <= prev.total {
        return None;
    }
    let delta_total = (next.total - prev.total) as f64;
    let delta_idle = next.idle.saturating_sub(prev.idle) as f64;
    let busy = (1.0 - (delta_idle / delta_total)) * 100.0;
    Some(busy.clamp(0.0, 100.0) as f32)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn busy_percent_tracks_falling_idle_share() {
        let prev = CpuJiffies {
            idle: 1_000,
            total: 2_000,
        };
        let next = CpuJiffies {
            idle: 1_100,
            total: 3_000,
        };
        // delta_idle=100, delta_total=1000 → busy 90%
        let pct = cpu_usage_from_jiffies(prev, next).expect("delta");
        assert!((pct - 90.0).abs() < 0.01, "got {pct}");
    }

    #[test]
    fn high_load_with_plenty_of_idle_is_not_100() {
        let prev = CpuJiffies {
            idle: 10_000,
            total: 20_000,
        };
        // ~39% idle share in the interval → ~61% busy (matches top-style idle)
        let next = CpuJiffies {
            idle: 10_390,
            total: 21_000,
        };
        let pct = cpu_usage_from_jiffies(prev, next).expect("delta");
        assert!(pct < 70.0, "must not saturate at 100 when idle remains: {pct}");
        assert!(pct > 50.0, "expected mid-range busy: {pct}");
    }

    #[test]
    fn unchanged_total_yields_none() {
        let sample = CpuJiffies {
            idle: 5,
            total: 10,
        };
        assert!(cpu_usage_from_jiffies(sample, sample).is_none());
    }
}
