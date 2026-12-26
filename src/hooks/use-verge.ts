import { useCallback } from 'react'

import { getMetaConfig, patchMetaConfig } from '@/services/cmds'
import { mutate } from '@/services/mutate'
import { getPreloadConfig, setPreloadConfig } from '@/services/preload'
import {
  revalidateQuery,
  setCacheData,
  useQuery,
} from '@/services/query-client'

export const useMeta = () => {
  const initialMetaConfig = getPreloadConfig()

  const { data: verge } = useQuery({
    queryKey: ['getMetaConfig'],
    queryFn: async () => {
      const config = await getMetaConfig()
      setPreloadConfig(config)
      return config
    },
    initialData: initialMetaConfig ?? undefined,
    revalidateOnMount: initialMetaConfig ? false : undefined,
    staleTime: 5000,
  })

  // Stable identity: many consumers list mutateMeta in their own callback
  // deps, so a per-render closure here would churn their memoization too.
  // The updater receives the live cache value (preload snapshot when the
  // cache is still empty) instead of a render-time snapshot, so an older
  // render cannot clobber a newer cache write.
  const mutateMeta = useCallback(
    (
      updater?: (prev: IVergeConfig | undefined) => IVergeConfig | undefined,
    ) => {
      if (updater === undefined) {
        void revalidateQuery(['getMetaConfig'])
        return
      }
      void setCacheData<IVergeConfig>(['getMetaConfig'], (current) =>
        updater(current ?? getPreloadConfig() ?? undefined),
      )
    },
    [],
  )

  // Callers own the error toast (GuardState onCatch / page onError), so the
  // funnel must not add a second one.
  const patchMeta = useCallback(async (value: Partial<IVergeConfig>) => {
    await mutate(() => patchMetaConfig(value), {
      id: 'patch-verge-config',
      revalidate: [['getMetaConfig']],
      errorNotice: false,
    })
  }, [])

  return {
    verge,
    mutateMeta,
    patchMeta,
  }
}
