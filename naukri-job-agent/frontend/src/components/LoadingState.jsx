import React from 'react';
import { Box, Card, CardContent, Grid, Skeleton, Stack } from '@mui/material';

function LoadingState({ variant = 'table', rows = 5 }) {
  if (variant === 'cards') {
    return (
      <Grid container spacing={2.5}>
        {Array.from({ length: rows }).map((_, idx) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={idx}>
            <Card>
              <CardContent>
                <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 2 }}>
                  <Skeleton variant="text" width="55%" height={20} />
                  <Skeleton variant="rounded" width={40} height={40} />
                </Stack>
                <Skeleton variant="text" width="40%" height={38} />
                <Skeleton variant="text" width="65%" height={18} />
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    );
  }

  if (variant === 'dashboard') {
    return (
      <Stack spacing={3}>
        <LoadingState variant="cards" rows={4} />
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, lg: 8 }}>
            <Card>
              <CardContent>
                <Skeleton variant="text" width="35%" height={28} sx={{ mb: 2 }} />
                <Skeleton variant="rounded" width="100%" height={280} />
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, lg: 4 }}>
            <Card>
              <CardContent>
                <Skeleton variant="text" width="50%" height={28} sx={{ mb: 2 }} />
                <Stack spacing={1.5}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} variant="rounded" width="100%" height={42} />
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Stack>
    );
  }

  return (
    <Box sx={{ p: 2.5 }}>
      <Stack spacing={1.5}>
        {Array.from({ length: rows }).map((_, idx) => (
          <Skeleton key={idx} variant="rounded" width="100%" height={44} />
        ))}
      </Stack>
    </Box>
  );
}

export default LoadingState;
