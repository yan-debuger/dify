import { page } from 'vite-plus/test/browser'
import { renderChatOwner } from '@/app/components/base/chat/chat/__tests__/chat-owner-preset'
import { consoleQuery } from '@/service/console'
import { createModelCatalogFixture, seedModelProviderQueries } from '@/test/console/model-provider'
import { apiError, hold, setupFakeApi } from '@/test/fake-api'
import { createFileUploadConfigFixture } from '@/test/fixtures/file-upload-config'
import { createTestNavigation } from '@/test/next-navigation'
import { createTestQueryClient } from '@/test/query-client'
import { AgentBuildChat } from '../build-chat'

vi.unmock('react-i18next')

const uploadLimits = createFileUploadConfigFixture({
  file_size_limit: 50,
  image_file_size_limit: 5,
})
const limitsKey = consoleQuery.files.upload.get.queryKey()
const api = setupFakeApi({ console: { files: { upload: { get: () => uploadLimits } } } })

async function renderBuild(queryClient = createTestQueryClient()) {
  seedModelProviderQueries(queryClient, [createModelCatalogFixture()])
  const { NavigationProvider } = createTestNavigation({ url: '/agents/agent-1/configure' })
  return renderChatOwner(
    <NavigationProvider>
      <AgentBuildChat
        agentId="agent-1"
        agentSoulConfig={{
          schema_version: 1,
          app_features: { file_upload: { enabled: true, allowed_file_types: ['document'] } },
        }}
        clearChatList={false}
        onClearChatListChange={() => {}}
      />
    </NavigationProvider>,
    queryClient,
  )
}

it('keeps text available while limits load, blocks files, and recovers after a manual retry', async () => {
  const initial = hold(api.console.files.upload.get)
  const retry = hold(api.console.files.upload.get)
  await renderBuild()

  const attach = page.getByRole('button', { name: 'Local upload', exact: true })
  const input = page.getByRole('textbox', { name: 'Describe what your agent should do' })
  const retryButton = page.getByRole('button', { name: 'Retry', exact: true })
  await expect.element(attach).toBeDisabled()
  await expect.element(attach).toHaveAccessibleDescription('Loading upload limits. Please wait.')
  await input.fill('Keep my draft')
  await expect.element(page.getByRole('button', { name: 'Start build' })).toBeEnabled()
  const files = new DataTransfer()
  files.items.add(new File(['report'], 'report.pdf', { type: 'application/pdf' }))
  input
    .element()
    .dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: files }))
  input.element().dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: files }))
  await expect.element(page.getByText('report.pdf')).not.toBeInTheDocument()

  initial.reject(apiError({ status: 503, message: 'Unavailable' }))
  await expect.element(attach).toHaveAccessibleDescription('Could not load upload limits.')
  await expect.element(attach).toBeDisabled()
  await retryButton.click()
  await expect.element(attach).toHaveAccessibleDescription('Loading upload limits. Please wait.')
  await expect.element(retryButton).not.toBeInTheDocument()
  retry.release()
  await expect.element(attach).toBeEnabled()
  await expect.element(input).toHaveValue('Keep my draft')
  await attach.click()
  await expect.element(page.getByRole('dialog').getByPlaceholder('Enter URL...')).toBeVisible()
  expect(api.console.files.upload.get).toHaveBeenCalledTimes(2)
})

it('continues using cached limits when a background refresh fails', async () => {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(limitsKey, uploadLimits)
  const refresh = hold(api.console.files.upload.get)
  await renderBuild(queryClient)
  const attach = page.getByRole('button', { name: 'Local upload', exact: true })
  const refetch = queryClient.refetchQueries({ queryKey: limitsKey })
  await refresh.arrived
  await expect.element(attach).toBeEnabled()
  refresh.reject(apiError({ status: 503, message: 'Unavailable' }))
  await refetch
  await expect.element(attach).toBeEnabled()
  await expect.element(page.getByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  await attach.click()
  await expect.element(page.getByRole('dialog').getByPlaceholder('Enter URL...')).toBeVisible()
})
